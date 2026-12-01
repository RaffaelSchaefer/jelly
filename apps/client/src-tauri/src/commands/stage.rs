//! Die Befehle zur Bühne: wer dort steht, was die Karte zeigt und was man auf ihr auslöst.

use serde::Serialize;
use tauri::{AppHandle, State};

use super::{session::session, Game, GameState};
use crate::{
    api::{Equipped, Me, Schedule, Stage, Trip},
    error::{Error, Result},
    popout,
};

/// Was die Karte bei jedem Lesen vom Server bekommt. Die Einstellungen des Geräts liest sie
/// getrennt mit [`super::get_settings`], denn sie gelten auch, wenn das Lesen scheitert.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MapState {
    /// Das eigene Jelly. Frisch je Lesen, denn ein neuer Code kann es ändern.
    own_id: i64,
    /// Regel `near_distance` der LAN: Bis dahin reicht eine Aufforderung, in Jelly-Einheiten.
    near_distance: f64,
    /// Der laufende Ausflug des eigenen Jellys. Die Bühne nennt ihn nicht, nur der eigene Stand.
    trip: Option<Trip>,
    /// Raumkarte und Jellies vom Server, `None`, solange keine LAN läuft: Dann zeigt die Karte das
    /// Wohnzimmer.
    stage: Option<Stage>,
    /// Wie das eigene Jelly aussieht. Ohne LAN steht es so im Wohnzimmer, aus dem eigenen Stand,
    /// den das Secret auch nach der LAN lesen darf.
    resident: Resident,
}

/// Das eigene Jelly, wie es im Wohnzimmer steht (`HomeResident` der Bühne). Namen wie auf der
/// Bühne, damit die Oberfläche es wie ein Jelly aus `GET /v1/stage` zeichnet.
#[derive(Debug, Clone, Serialize)]
pub struct Resident {
    /// Spieler-ID, dieselbe wie auf der Bühne.
    id: i64,
    /// Anzeigename.
    name: String,
    /// Farbe als Schlüssel aus dem Katalog.
    color: String,
    /// Was das Jelly trägt, je Platz.
    equipped: Equipped,
}

impl From<&Me> for Resident {
    fn from(me: &Me) -> Self {
        Self {
            id: me.id,
            name: me.name.clone(),
            color: me.color.clone(),
            equipped: me.equipped.clone(),
        }
    }
}

impl MapState {
    /// Fasst eigenen Stand, Regel und Bühne zusammen. `stage` ist `None` ohne laufende LAN.
    fn new(me: &Me, near_distance: f64, stage: Option<Stage>) -> Self {
        Self {
            own_id: me.id,
            near_distance,
            trip: me.trip.clone(),
            stage,
            resident: Resident::from(me),
        }
    }
}

/// Liest, wer gerade auf der Bühne steht.
///
/// # Fehler
///
/// Sitzungs-, Netzwerk- oder Serverfehler.
#[tauri::command]
pub async fn get_stage(app: AppHandle, state: State<'_, GameState>) -> Result<Stage> {
    let api = {
        let mut slot = state.0.lock().await;
        let session = session(&app, &mut slot).await?;
        session.registered()?;
        session.api.clone()
    };
    // Ohne Lock: Hinge diese Anfrage, warteten alle Aktionen des Pets mit.
    api.stage().await
}

/// Liest das Programm der laufenden, sonst der nächsten LAN. Das geht auch ohne Konto.
///
/// # Fehler
///
/// Sitzungs-, Netzwerk- oder Serverfehler.
#[tauri::command]
pub async fn get_schedule(app: AppHandle, state: State<'_, GameState>) -> Result<Schedule> {
    let api = {
        let mut slot = state.0.lock().await;
        // Ohne Secret: Ein abgelehntes Secret soll den Zeitplan nicht verhindern.
        session(&app, &mut slot).await?.api.anonymous()
    };
    // Ohne Lock, wie `get_stage`.
    api.schedule().await
}

/// Schickt das Jelly auf einen Ausflug zu einem Punkt der Bühne, in Prozent.
///
/// # Fehler
///
/// Sitzungs-, Netzwerk- oder Serverfehler, etwa `invalid_trip`.
#[tauri::command]
pub async fn go_to(app: AppHandle, state: State<'_, GameState>, x: f64, y: f64) -> Result<Game> {
    let mut slot = state.0.lock().await;
    let session = session(&app, &mut slot).await?;
    session.registered()?;
    let me = session.api.go_to(x, y).await?;
    session.set_me(me);
    Ok(session.game())
}

/// Lässt ein Jelly aufleuchten. Den Lichtkegel zeichnet die Bühne, sobald das Ereignis ankommt.
///
/// # Fehler
///
/// Sitzungs-, Netzwerk- oder Serverfehler, etwa `highlight_cooldown`.
#[tauri::command]
pub async fn highlight_player(
    app: AppHandle,
    state: State<'_, GameState>,
    player_id: i64,
) -> Result<Game> {
    let mut slot = state.0.lock().await;
    let session = session(&app, &mut slot).await?;
    session.registered()?;
    let me = session.api.highlight(player_id).await?;
    session.set_me(me);
    Ok(session.game())
}

/// Fehlercode, wenn ein Stapel weiter weg steht als `near_distance`.
const TOO_FAR: &str = "too_far";
/// Fehlercode der Bühne, solange keine LAN läuft.
const NO_ACTIVE_LAN: &str = "no_active_lan";

/// Macht aus dem Fehler `code` des Servers ein `None`. Die Oberfläche bekommt Fehler nur als Text
/// und könnte ihn sonst nicht erkennen.
///
/// # Fehler
///
/// Jeder andere Fehler aus `result`.
fn unless_code<T>(code: &str, result: Result<T>) -> Result<Option<T>> {
    match result {
        Ok(value) => Ok(Some(value)),
        Err(Error::Server { code: refused, .. }) if refused == code => Ok(None),
        Err(error) => Err(error),
    }
}

/// Macht aus `too_far` ein `None`. Die Karte lässt das Jelly dann erst hinlaufen und versucht es
/// bei der Ankunft noch einmal.
///
/// # Fehler
///
/// Jeder andere Fehler aus `result`.
fn unless_too_far<T>(result: Result<T>) -> Result<Option<T>> {
    unless_code(TOO_FAR, result)
}

/// Macht aus `no_active_lan` ein `None`: Ohne laufende LAN zeigt die Karte das Wohnzimmer statt
/// eines Fehlers. `not_joined` bleibt ein Fehler, denn dann läuft eine LAN.
///
/// # Fehler
///
/// Jeder andere Fehler aus `result`.
fn unless_no_lan<T>(result: Result<T>) -> Result<Option<T>> {
    unless_code(NO_ACTIVE_LAN, result)
}

/// Beginnt einen Stapel, wo das Jelly steht. Es steht unten, Ausflug und Folgen enden.
///
/// # Fehler
///
/// Sitzungs-, Netzwerk- oder Serverfehler.
#[tauri::command]
pub async fn start_stack(app: AppHandle, state: State<'_, GameState>) -> Result<Game> {
    let mut slot = state.0.lock().await;
    let session = session(&app, &mut slot).await?;
    session.registered()?;
    let answer = session.api.start_stack().await?;
    session.set_me(answer.me);
    Ok(session.game())
}

/// Lässt das Jelly oben auf einen Stapel klettern. `None`, solange es dafür zu weit weg steht.
///
/// # Fehler
///
/// Sitzungs-, Netzwerk- oder Serverfehler, etwa `stack_full` oder `stack_not_found`, nicht aber
/// `too_far`.
#[tauri::command]
pub async fn join_stack(
    app: AppHandle,
    state: State<'_, GameState>,
    stack_id: i64,
) -> Result<Option<Game>> {
    let mut slot = state.0.lock().await;
    let session = session(&app, &mut slot).await?;
    session.registered()?;
    let Some(answer) = unless_too_far(session.api.join_stack(stack_id).await)? else {
        return Ok(None);
    };
    session.set_me(answer.me);
    Ok(Some(session.game()))
}

/// Lässt das Jelly vom Stapel steigen. Ohne Stapel ändert sich nichts.
///
/// # Fehler
///
/// Sitzungs-, Netzwerk- oder Serverfehler.
#[tauri::command]
pub async fn leave_stack(app: AppHandle, state: State<'_, GameState>) -> Result<Game> {
    let mut slot = state.0.lock().await;
    let session = session(&app, &mut slot).await?;
    session.registered()?;
    let me = session.api.leave_stack().await?;
    session.set_me(me);
    Ok(session.game())
}

/// Liest, was die Karte zeigt. Öffnet keine Sitzung, das Laden gehört dem Pet-Fenster. Läuft keine
/// LAN, kommt der Stand ohne Bühne: Ob eine LAN läuft, sagt die Bühne selbst, nicht der gemerkte
/// Stand der Sitzung, denn der kennt ein Ende erst nach dem nächsten Lesen.
///
/// # Fehler
///
/// [`Error::NotRegistered`] ohne geladene Sitzung oder Konto, sonst Netzwerk- oder Serverfehler,
/// etwa `not_joined` während einer LAN ohne dieses Konto.
#[tauri::command]
pub async fn get_map_state(app: AppHandle, state: State<'_, GameState>) -> Result<MapState> {
    let (api, mut map) = {
        let mut slot = state.0.lock().await;
        let session = slot.as_mut().ok_or(Error::NotRegistered)?;
        // Über `refresh`, damit der neue Stream beim frischen Stand beginnt und das Pet nichts
        // zweimal hört, was es schon gehört hat.
        if !session.stream.is_running() {
            session.refresh(&app).await?;
        }
        let me = session.registered()?;
        let near_distance = session.lan.rules.near_distance;
        (session.api.clone(), MapState::new(me, near_distance, None))
    };
    // Ohne Lock, wie `get_stage`.
    map.stage = unless_no_lan(api.stage().await)?;
    Ok(map)
}

/// Öffnet die Karte oder holt sie nach vorn.
///
/// Asynchron, denn ein Fenster aus einem synchronen Befehl blockiert unter Windows die App.
///
/// # Fehler
///
/// [`Error::Window`], wenn sich das Fenster nicht öffnen lässt.
#[tauri::command]
pub async fn open_map(app: AppHandle) -> Result<()> {
    popout::open(&app, popout::MAP)
}

/// Öffnet den Shop oder holt ihn nach vorn. Asynchron aus demselben Grund wie [`open_map`].
///
/// # Fehler
///
/// [`Error::Window`], wenn sich das Fenster nicht öffnen lässt.
#[tauri::command]
pub async fn open_shop(app: AppHandle) -> Result<()> {
    popout::open(&app, popout::SHOP)
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Ein Fehler des Servers mit `code`.
    fn refused(code: &str) -> Result<()> {
        Err(Error::Server {
            code: code.into(),
            message: "Nein.".into(),
        })
    }

    /// Ein Stand nach der LAN, wie `GET /v1/players/me` ihn liefert.
    fn me_after_the_lan() -> Me {
        serde_json::from_value(serde_json::json!({
            "server_time": 1_795_000_000_000_i64, "last_event_id": 42, "id": 7, "name": "Glibber",
            "color": "mint", "equipped": { "head": { "key": "beanie", "color": "#4cc9f0" } },
            "hidden": false, "lan": { "slug": "ucb-2026", "name": "UCB LAN 2026", "active": false },
            "xp": 0, "level": 1, "total_xp": 230, "next_poke_at": null, "reports": null,
            "sign": null, "lans_attended": 1, "badges": [], "cosmetics": ["beanie"],
            "achievements": [], "awards": []
        }))
        .unwrap()
    }

    #[test]
    fn without_a_lan_the_map_gets_no_stage_but_the_own_jelly() {
        let stage = unless_no_lan::<Stage>(refused(NO_ACTIVE_LAN).map(|()| unreachable!()));
        let map = MapState::new(&me_after_the_lan(), 1.5, stage.unwrap());
        let sent = serde_json::to_value(&map).unwrap();
        assert_eq!(
            sent,
            serde_json::json!({
                "ownId": 7, "nearDistance": 1.5, "trip": null, "stage": null,
                "resident": {
                    "id": 7, "name": "Glibber", "color": "mint",
                    "equipped": { "head": { "key": "beanie", "color": "#4cc9f0" } }
                }
            })
        );
    }

    #[test]
    fn only_no_active_lan_turns_into_no_stage() {
        assert!(matches!(unless_no_lan(refused(NO_ACTIVE_LAN)), Ok(None)));
        assert!(matches!(unless_no_lan(Ok(())), Ok(Some(()))));
        // Eine LAN läuft, nur ohne dieses Konto: Das bleibt ein Fehler mit Text.
        assert!(matches!(
            unless_no_lan(refused("not_joined")),
            Err(Error::Server { code, .. }) if code == "not_joined"
        ));
        assert!(matches!(
            unless_no_lan(refused(TOO_FAR)),
            Err(Error::Server { code, .. }) if code == TOO_FAR
        ));
    }

    #[test]
    fn only_too_far_turns_into_none() {
        assert!(matches!(unless_too_far(refused(TOO_FAR)), Ok(None)));
        assert!(matches!(unless_too_far(Ok(())), Ok(Some(()))));
        assert!(matches!(
            unless_too_far(refused("stack_full")),
            Err(Error::Server { code, .. }) if code == "stack_full"
        ));
        assert!(matches!(
            unless_too_far::<()>(Err(Error::NotRegistered)),
            Err(Error::NotRegistered)
        ));
    }
}
