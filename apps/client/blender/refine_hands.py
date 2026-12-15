"""Erneuert nur die acht Sammlungen für Plüsch, Pokal und Schild in der offenen Szene."""

import bpy

import generator

import build_cat_paws
import build_chicken
import build_golden_cup
import build_goose
import build_kite_shield
import build_kitten
import build_long_schnoerbi
import build_yarn_ball


BUILDERS = {
    "cat-paws": build_cat_paws,
    "chicken": build_chicken,
    "golden-cup": build_golden_cup,
    "goose": build_goose,
    "kite-shield": build_kite_shield,
    "kitten": build_kitten,
    "long-schnoerbi": build_long_schnoerbi,
    "yarn-ball": build_yarn_ball,
}


def run():
    """Erhält die Sammlungen, ihre Sichtbarkeit und alle fremden Meshes und Materialien."""
    for key, module in BUILDERS.items():
        generator.rebuild(bpy.data.collections[key], module.build)
