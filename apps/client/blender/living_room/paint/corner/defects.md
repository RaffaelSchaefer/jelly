# corner: defects before pass 2 (from look0/*.png)

Pizza

- Open lid tilted ~157 deg lies almost flat backwards and runs into the couch's front arm and throw
  (lid reaches y -2.89, arm starts at y -4.38, x 3.8).
- Box is a slab with three thin sticks for walls: no back wall, no wall thickness at the front, no side
  flaps or tuck flap on the lid, no hinge. Lower boxes are pillows (soft), not boxes.
- No printed lid anywhere visible (open lid shows its plain inside, closed boxes are hidden under it).
- Pizza: flat gold disc + pink buttons; crust ends just stop, the gap reads as a pac-man. No cheese
  texture, one kind of topping.
- Can at (2.15, -5.2) sits where the boxes should move.

Plant

- Seven flat almond leaves on straight sticks: reads as a generic sapling, not a monstera; no cuts.
- Leaves are huge and lean over the side table and couch arm, the crown is sparse and one-sided from
  above; stems all leave from one point like a bundle of sticks.
- Pot: plain white bucket, no saucer, soil flat dark disc barely visible.

Crate (LAN box)

- Called "open" but the top is closed (inside plate sits below the lid surface): reads as a closed box.
- Cables are three stacked rings like a donut stack, nothing spills out.
- Switch is a flat ink slab with LEDs.

Backpack

- A green blob with a yellow pillow: no straps, no zipper, no top/bottom distinction.

Side table

- Top uses the tiling wood picture (pinkish, no grain direction); edge plain. OK shape.
- Snacks are round balls (read as candy/gumballs), bowl plain.

Cans

- Kit cans use neon materials: not paintable (neon keys are not in the atlas). Leave as the room's
  glowing energy-drink convention.

# What was done (pass 2)

- Pizza: rebuilt as folded boxes (tray tub with 0.03 walls, lid hinged at the back, tuck flap and two
  side ears on the open lid, lid open at 107 deg). Two closed boxes stacked askew at (1.5, -5.1), open box
  on the floor at (2.88, -5.05): max x 3.52, couch arm starts at x 3.8 / throw 4.04. Pizza: cheese with
  gap toward the camera, toasted rim sweep, pepperoni caps; painted melt, basil, olives, toast, grease.
- Print: original pizzeria logo (red border, roundel, mint jelly mascot with chef hat, banner with
  unreadable dashes) on the closed top lid and the inside of the open lid, painted with path fills whose
  points are looked up only on triangles facing the printed side. Earlier smear (red blob cut at the
  island edge, pass2/t_pizza.png) most likely (inferred) came from a fill crossing the island edge; the new print uses face-restricted UVs.
- Plant: monstera with 7 split leaves (3 cuts per side, heart base, fold and droop), arching stems,
  glazed pink pot with rim, saucer, domed soil; crown x 5.59..7.90, y -5.92..-3.63.
- Crate: real open tub (tapered, 0.07 walls), three cable coils (all neon now), cable spilling over the right rim to a plug on free floor (the first route ran under the beanbag),
  switch leaning at the back with LEDs; painted trim band, ports.
- Backpack: tapered top, straps on the back, base, one zip pull; painted zips.
- Side table: lipped top on a plain key (painted wood rings), nachos instead of balls.
- UV islands 569 -> 331 (no solidify rim on leaves, chips without sides, pepperoni without undersides,
  no bevel strips on the boxes), which raised the texel density ~20 %.
- Rose can moved from under the sky beanbag's rim to the floor at (-1.3, -5.55). Low box lid printed too.
