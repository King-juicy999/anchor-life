# Character Design Specification

## Overview
New player character model to replace the capsule fallback that looks like a stick figure.

## Current Issues
- Player fallback character is a blue capsule that looks like a stick figure
- User reported "black dot" appearance issue
- Need a full-fledged game character with neat animations

## Reference Image
See `docs/character-placeholder.svg` for the visual design concept.

## Design Requirements

### Character Style
- NOT stick figure / Roblox / Minecraft style
- Realistic human proportions
- Anima 2D/Nigerian university student aesthetic
- Should work with Phaser 3 + Three.js

### Character Features
- Head with natural proportions (larger head, smaller body)
- Simple facial features (2 eyes, nose, mouth)
- University student attire (shirt, trousers, sneakers)
- Hair/Cap style suitable for campus environment

### Animation Requirements
The model needs to support these animations (from sportsPlay.js references):
- Idle
- Walk
- Run
- Sit
- PickUp
- CheckItem
- OpenDoor

### Material Names Expected
Based on skin.js PARTS system:
- SkinTone material
- CapAndHair material
- LagosTealShirt material
- DenimTrousers material
- StreetSneakers material

## Model File Location
`core/static/core/models/player.glb`

## Scale Constants
- MODEL = 0.85 (from sportsPlay.js)
- WORLD_SCALE = 1.5 (from config.js)

## Next Steps
1. Create actual GLB model matching this specification
2. Update player.glb with the new model
3. Test animations work correctly
4. Verify multiplayer synchronization works