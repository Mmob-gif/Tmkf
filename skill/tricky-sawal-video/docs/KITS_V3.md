# Engine v3 kit catalogue (generated)

Written by `engine/tools/kitdoc.mjs` from the live registry: every kit is built once and its card read back.
Run it again after adding or changing a kit. Units cm; kit frame: x right, y FRONT, z up, origin on the floor under the centre.
Place a kit: `W.kit(id, kind, { at: [x, y], yaw, st: {states}, o: {options} })` or on another kit's anchor: `{ on: [kitId, anchor, [right, fwd]] }`.

58 kits: `ambulance`, `auto`, `bench`, `bicycle`, `bottle`, `bucket`, `bulb`, `bus`, `bush`, `car`, `chair`, `clinic`, `cot`, `crate`, `desk`, `drain`, `drum`, `dustbin`, `extinguisher`, `firstaid`, `fort`, `godown`, `handpump`, `house`, `hut`, `hydrant`, `lantern`, `lpg`, `manhole`, `matka`, `milestone`, `motorbike`, `padlock`, `phone`, `pole`, `police`, `register`, `roadsign`, `rock`, `room`, `sack`, `shelf`, `shutter`, `signboard`, `standpost`, `streetlight`, `suv`, `switchboard`, `table`, `tap`, `taxi`, `tree`, `truck`, `tubelight`, `tumbler`, `van`, `wallsign`, `woodchair`

## ambulance — ambulance (van, stretcher, beacon)
- size 150 × 350 × 195 cm · place `floor` · 8 collider(s)
- states: `roll: 0` · `steer: 0` · `lights: false` · `siren: false` · `doorFR: 0` · `doorFL: 0` · `doorSR: 0` · `doorSL: 0`
- anchors: `outFR` [123, 37, 0] yaw -90, `outFL` [-123, 37, 0] yaw 90, `outSR` [123, -30, 0] yaw -90, `outSL` [-123, -30, 0] yaw 90, `boot` [0, -218, 0], `roofTop` [0, -41, 184], `stretcher` [22, -80, 65] yaw 180
- seats: `driver` [32, 44, 56] driver, `front` [-32, 44, 56], `attendant` [-50, -43, 52]
- pivots: `doorFR`, `doorFL`, `doorSR`, `doorSL`, `steeringTilt`, `steeringWheel`, `wheelFRSteer`, `wheelFR`, `wheelFLSteer`, `wheelFL`, `wheelRRSteer`, `wheelRR`, `wheelRLSteer`, `wheelRL`

## auto — auto-rickshaw (3 passengers)
- size 134 × 262 × 180 cm · place `floor` · 5 collider(s)
- states: `roll: 0` · `steer: 0` · `lights: false` · `brake: false`
- uses:
  - no doors: passengers step in from the left (anchor outL) or right (outR), the driver from the right (outDriver)
  - seats driver, p1 p2 p3 (rear bench)
  - steer turns the handlebar and the front wheel together
- anchors: `outL` [-110, -45, 0] yaw 90, `outR` [110, -45, 0] yaw -90, `outDriver` [100, 20, 0] yaw -90
- seats: `driver` [0, 20, 74] driver, `p1` [36, -58, 72], `p2` [0, -58, 72], `p3` [-36, -58, 72]
- grips: `barR` (power, on handlebar), `barL` (power, on handlebar)
- pivots: `wheelFSteer`, `wheelF`, `handlebar`, `wheelRLSteer`, `wheelRL`, `wheelRRSteer`, `wheelRR`

## bench — park bench (3 seats)
- size 160 × 60 × 86 cm · place `floor` · 6 collider(s)
- states: -
- anchors: `top` [0, 0, 46]
- seats: `seat1` [-48, 2, 46], `seat2` [0, 2, 46], `seat3` [48, 2, 46]

## bicycle — bicycle (roadster)
- size 60 × 186 × 110 cm · place `floor` · 1 collider(s)
- states: `roll: 0` · `steer: 0` · `stand: "down"` · `lean: 0`
- uses:
  - stand down (parked upright) | up (riding)
  - seats rider (saddle), carrier (sit astride the rear rack)
  - pedals turn with roll; grips barR/barL; pedal anchors pedalR/pedalL
- anchors: `pedalR` [15, 0, -16], `pedalL` [-15, 0, 18], `mountL` [-45, -10, 0] yaw 90
- seats: `rider` [0, -19, 102] astride, `carrier` [0, -52, 86] astride
- grips: `barL` (power, on handlebar), `barR` (power, on handlebar)
- pivots: `wheelRSteer`, `wheelR`, `handlebar`, `wheelFSteer`, `wheelF`, `crank`, `stand`

## bottle — plastic bottle with liquid
- size 8 × 8 × 27 cm · place `surface` · 1 collider(s)
- states: `fill: 0.9` · `liquid: "#a06a2a"` · `cap: true`
- anchors: `mouth` [0, 0, 25], `top` [0, 0, 27]
- grips: `body` (power), `neck` (power)

## bucket — plastic bucket with handle
- size 32 × 32 × 34 cm · place `floor` · 1 collider(s)
- states: `fill: 0.5`
- grips: `handle` (hook)
- pivots: `handle`

## bulb — hanging bulb
- size 8 × 8 × 60 cm · place `hang` · 1 collider(s)
- states: `on: true`

## bus — bus (state transport, 2+2, 41 seats)
- size 250 × 1100 × 325 cm · place `floor` · 6 collider(s)
- states: `roll: 0` · `steer: 0` · `lights: false` · `brake: false` · `door1: 0` · `door2: 0` · `cabinLight: false`
- uses:
  - doors door1 (front, left side) and door2 (rear, left side) fold inward
  - seats: driver + s<row><A-D> (A,B left of the aisle, C,D right)
  - drive (roll / steer)
- anchors: `door1Out` [-180, 302, 0] yaw 90, `door1In` [-55, 302, 100], `door2Out` [-180, -131, 0] yaw 90, `door2In` [-55, -131, 100] yaw 180, `roofTop` [0, 0, 323]
- seats: `driver` [85, 434, 150] driver, `s1C` [48, 336, 144], `s1D` [94, 336, 144], `s2C` [48, 260, 144], `s2D` [94, 260, 144], `s3A` [-94, 184, 144], `s3B` [-48, 184, 144], `s3C` [48, 184, 144], `s3D` [94, 184, 144], `s4A` [-94, 108, 144], `s4B` [-48, 108, 144], `s4C` [48, 108, 144], `s4D` [94, 108, 144], `s5A` [-94, 32, 144], `s5B` [-48, 32, 144], `s5C` [48, 32, 144], `s5D` [94, 32, 144], `s6A` [-94, -44, 144], `s6B` [-48, -44, 144], `s6C` [48, -44, 144], `s6D` [94, -44, 144], `s7C` [48, -120, 144], `s7D` [94, -120, 144], `s8C` [48, -196, 144], `s8D` [94, -196, 144], `s9A` [-94, -272, 144], `s9B` [-48, -272, 144], `s9C` [48, -272, 144], `s9D` [94, -272, 144], `s10A` [-94, -348, 144], `s10B` [-48, -348, 144], `s10C` [48, -348, 144], `s10D` [94, -348, 144], `s11A` [-94, -424, 144], `s11B` [-48, -424, 144], `s11C` [48, -424, 144], `s11D` [94, -424, 144]
- pivots: `door1a`, `door1b`, `door2a`, `door2b`, `steeringTilt`, `steeringWheel`, `wheelFRSteer`, `wheelFR`, `wheelFLSteer`, `wheelFL`, `wheelRRSteer`, `wheelRR`, `wheelRLSteer`, `wheelRL`

## bush — bush (leaf clusters, optional flowers)
- size 160 × 160 × 110 cm · place `ground` · 1 collider(s)
- states: -

## car — car (small hatchback, 5 seats)
- size 168 × 382 × 150 cm · place `floor` · 8 collider(s)
- states: `roll: 0` · `steer: 0` · `lights: false` · `brake: false` · `doorFR: 0` · `doorFL: 0` · `doorRR: 0` · `doorRL: 0`
- uses:
  - drive (roll / steer)
  - open any door (doorFR doorFL doorRR doorRL 0..1)
  - sit: seats driver, front, rearR, rearM, rearL (each knows its door and the spot outside it)
- anchors: `outFR` [132, 34, 0] yaw -90, `outFL` [-132, 34, 0] yaw 90, `outRR` [132, -51, 0] yaw -90, `outRL` [-132, -51, 0] yaw 90, `boot` [0, -230, 0], `roofTop` [0, -36, 148]
- seats: `driver` [38, 14, 47] driver, `front` [-38, 14, 47], `rearR` [40, -64, 48], `rearM` [0, -64, 48], `rearL` [-40, -64, 48]
- pivots: `doorFR`, `doorFL`, `doorRR`, `doorRL`, `steeringTilt`, `steeringWheel`, `wheelFRSteer`, `wheelFR`, `wheelFLSteer`, `wheelFL`, `wheelRRSteer`, `wheelRR`, `wheelRLSteer`, `wheelRL`

## chair — plastic chair (monobloc)
- size 54 × 52 × 84 cm · place `floor` · 6 collider(s)
- states: -
- anchors: `top` [0, 2, 46]
- seats: `seat` [0, 2, 46]

## clinic — roadside clinic (room + sign)
- size 560 × 460 × 400 cm · place `floor` · 2 walkable surface(s) · 14 collider(s)
- states: `lights: true` · `door0: 0` · `win0: 1`
- anchors: `door0Out` [-140, -293, 23], `door0In` [-140, -130, 15] yaw -180, `door0Knock` [-155, -224, 150], `door0Push` [-172, -221, 115], `wallS` [0, -200, 15], `wallSOut` [0, -223, 15] yaw -180, `wallW` [-250, 0, 15] yaw 90, `wallWOut` [-273, 0, 15] yaw -90, `wallN` [0, 200, 15] yaw 180, `wallNOut` [0, 223, 15], `wallE` [250, 0, 15] yaw 270, `wallEOut` [273, 0, 15] yaw 90, `roof` [0, 0, 320], `floor` [0, 0, 17], `cornerNE` [210, 160, 17] yaw 180, `cornerNW` [-210, 160, 17] yaw 180, `cornerSE` [210, -160, 17], `cornerSW` [-210, -160, 17]
- pivots: `door0`, `win0a`, `win0b`, `win1a`, `win1b`

## cot — charpai (rope cot) with durrie and pillow
- size 96 × 196 × 50 cm · place `floor` · 5 collider(s)
- states: -
- anchors: `top` [0, 0, 45], `head` [0, 69, 54]
- seats: `edge` [32, 0, 44]

## crate — plastic crate
- size 55 × 38 × 30 cm · place `floor` · 1 collider(s)
- states: -
- anchors: `top` [0, 0, 30]

## desk — office desk with drawers
- size 120 × 62 × 76 cm · place `floor` · 4 collider(s)
- states: -
- anchors: `top` [0, 0, 76], `phoneSpot` [36, -10, 76], `registerSpot` [-14, -4, 76], `worker` [0, -52, 0], `visitor` [0, 62, 0] yaw 180

## drain — open drain (nali) with slabs
- size 64 × 300 × 44 cm · place `ground` · cuts the ground · 3 collider(s)
- states: -

## drum — 200 L oil drum
- size 58 × 58 × 88 cm · place `floor` · 1 collider(s)
- states: -
- anchors: `top` [0, 0, 88]

## dustbin — dustbin with lid
- size 48 × 48 × 76 cm · place `floor` · 1 collider(s)
- states: `open: 0`
- anchors: `mouth` [0, 0, 72]
- grips: `lid` (pinch, on lid)
- pivots: `lid`

## extinguisher — fire extinguisher (ABC 6 kg)
- size 26 × 22 × 62 cm · place `floor` · 1 collider(s)
- states: `pin: "in"` · `spray: 0`
- uses:
  - pull the pin (pin: out)
  - aim the hose and squeeze (spray 0..1: hose comes off its clip, powder cloud)
- grips: `carry` (hook), `squeeze` (power), `hose` (power)
- pivots: `lever`

## firstaid — first-aid box
- size 34 × 18 × 22 cm · place `surface` · 1 collider(s)
- states: `open: 0`
- grips: `handle` (hook)
- pivots: `lid`

## fort — hill fort (walls, bastions, gate, palace)
- size 6000 × 4600 × 1500 cm · place `ground` · 17 walkable surface(s) · 60 collider(s)
- states: `gate: 0` · `flags: true`
- uses:
  - enter
  - climb
  - look out
- anchors: `bastion1` [-3000, 2300, 1076] yaw -52.52382043863863, `bastion2` [3000, 2300, 1076] yaw 52.52382043863863, `bastion3` [3000, -2300, 1076] yaw 127.47617956136138, `bastion4` [-3000, -2300, 1076] yaw -127.47617956136138, `bastion5` [0, -2300, 1076] yaw 180, `bastion6` [-3000, 0, 1076] yaw -90, `bastion7` [3000, 0, 1076] yaw 90, `stairFoot` [-870, 2065, 0] yaw -90, `stairTop` [-2330, 2200, 950], `palaceDoor` [0, -150, 0] yaw 180, `palaceIn` [0, -930, 64], `palaceRoof` [0, -450, 746], `gateOut` [0, 3240, 0] yaw 180, `gateIn` [0, 1760, 0] yaw 180, `court` [0, 0, 0] yaw 180, `rampart` [1500, 2160, 950]
- pivots: `gateL`, `gateR`, `flagL`, `flagR`

## godown — godown (tin roof, shutter, door, ventilators)
- size 1250 × 850 × 720 cm · place `floor` · 3 walkable surface(s) · 30 collider(s)
- states: `lights: false` · `shutter0: 0` · `door0: 0`
- uses:
  - shutter0 (front bay), door0 (the chowkidar's door), lights
  - anchors: floor, sleep (a clear spot for a cot), stock (the stacked sacks)
- anchors: `shutter0Out` [-150, -483, 0], `shutter0In` [-150, -320, 15] yaw -180, `shutter0LockL` [11, -433, 18], `shutter0LockR` [-311, -433, 18], `door0Out` [300, -493, 23], `door0In` [300, -330, 15] yaw -180, `door0Knock` [286, -424, 150], `door0Push` [270, -421, 115], `wallS` [0, -400, 15], `wallSOut` [0, -423, 15] yaw -180, `wallW` [-600, 0, 15] yaw 90, `wallWOut` [-623, 0, 15] yaw -90, `wallN` [0, 400, 15] yaw 180, `wallNOut` [0, 423, 15], `wallE` [600, 0, 15] yaw 270, `wallEOut` [623, 0, 15] yaw 90, `floor` [0, 0, 17], `cornerNE` [560, 360, 17] yaw 180, `cornerNW` [-560, 360, 17] yaw 180, `cornerSE` [560, -360, 17], `cornerSW` [-560, -360, 17], `stock` [-150, 260, 17], `sleep` [-440, -40, 17] yaw 90
- pivots: `door0`

## handpump — hand pump (India Mark II)
- size 150 × 260 × 112 cm · place `floor` · 5 collider(s)
- states: `handle: 0.7` · `flow: 0`
- uses:
  - pump: drive handle between +1 (up) and -1 (down), flow follows the down-strokes
  - a bucket goes on anchor 'under' below the spout
- anchors: `pumper` [0, -128, 10], `under` [0, 25, 10], `drinker` [26, 30, 10] yaw -90
- grips: `handle` (power, on handle), `handle2` (power, on handle)
- pivots: `handle`

## house — small house (flat roof, tank)
- size 720 × 560 × 420 cm · place `floor` · 2 walkable surface(s) · 14 collider(s)
- states: `lights: false` · `door0: 0` · `win0: 1` · `win1: 1`
- anchors: `door0Out` [0, -343, 23], `door0In` [0, -180, 15] yaw -180, `door0Knock` [-15, -274, 150], `door0Push` [-32, -271, 115], `wallS` [0, -250, 15], `wallSOut` [0, -273, 15] yaw -180, `wallW` [-330, 0, 15] yaw 90, `wallWOut` [-353, 0, 15] yaw -90, `wallN` [0, 250, 15] yaw 180, `wallNOut` [0, 273, 15], `wallE` [330, 0, 15] yaw 270, `wallEOut` [353, 0, 15] yaw 90, `roof` [0, 0, 330], `floor` [0, 0, 17], `cornerNE` [290, 210, 17] yaw 180, `cornerNW` [-290, 210, 17] yaw 180, `cornerSE` [290, -210, 17], `cornerSW` [-290, -210, 17]
- pivots: `door0`, `win0a`, `win0b`, `win1a`, `win1b`

## hut — village hut (mud, thatch)
- size 520 × 420 × 420 cm · place `floor` · 2 walkable surface(s) · 12 collider(s)
- states: `door0: 0` · `win0: 1`
- anchors: `door0Out` [-60, -260, 30], `door0In` [-60, -90, 20] yaw -180, `door0Knock` [-72, -191, 155], `door0Push` [-86, -188, 120], `wallS` [0, -160, 20], `wallSOut` [0, -190, 20] yaw -180, `wallW` [-210, 0, 20] yaw 90, `wallWOut` [-240, 0, 20] yaw -90, `wallN` [0, 160, 20] yaw 180, `wallNOut` [0, 190, 20], `wallE` [210, 0, 20] yaw 270, `wallEOut` [240, 0, 20] yaw 90, `floor` [0, 0, 22], `cornerNE` [170, 120, 22] yaw 180, `cornerNW` [-170, 120, 22] yaw 180, `cornerSE` [170, -120, 22], `cornerSW` [-170, -120, 22]
- pivots: `door0`, `win0a`, `win0b`

## hydrant — fire hydrant (pillar)
- size 46 × 44 × 82 cm · place `floor` · 3 collider(s)
- states: `open: 0` · `capFront: "on"` · `capL: "on"` · `capR: "on"`
- uses:
  - turn the top nut with a hydrant key (open 0..1, two full turns)
  - take a cap off (capFront / capL / capR: on | off)
  - water jets from an uncapped outlet while open
- anchors: `operator` [0, -45, 0], `hoseFront` [0, 20, 36]
- grips: `nut` (key)
- pivots: `nut`, `capFrontArm`, `capLArm`, `capRArm`

## lantern — hurricane lantern
- size 18 × 18 × 30 cm · place `surface` · 1 collider(s)
- states: `on: true`
- grips: `handle` (hook)

## lpg — LPG cylinder (14.2 kg)
- size 32 × 32 × 66 cm · place `floor` · 1 collider(s)
- states: `regulator: "off"`
- grips: `collar` (hook)

## manhole — manhole cover
- size 70 × 70 × 2 cm · place `ground` · 1 collider(s)
- states: -

## matka — clay water pot (matka) on a ring
- size 42 × 42 × 50 cm · place `surface` · 1 collider(s)
- states: -
- anchors: `mouth` [0, 0, 46]
- grips: `neck` (power)

## milestone — kilometre stone (milestone)
- size 46 × 22 × 66 cm · place `ground` · 1 collider(s)
- states: -
- anchors: `top` [0, 0, 66], `sitOn` [0, 0, 60]

## motorbike — motorbike (commuter)
- size 72 × 196 × 118 cm · place `floor` · 1 collider(s)
- states: `roll: 0` · `steer: 0` · `lights: false` · `brake: false` · `stand: "side"` · `lean: 0`
- uses:
  - stand: side (parked, leans left on its side stand) | up (riding, upright; lean = deg into a turn)
  - seats rider, pillion; footpegs anchors pegR/pegL, pillionPegR/L; grips barR/barL
- anchors: `pegR` [16, 4, 36], `pegL` [-16, 4, 36], `pillionPegR` [16, -40, 44], `pillionPegL` [-16, -40, 44], `mountL` [-55, -16, 0] yaw 90
- seats: `rider` [0, -16, 85] astride, `pillion` [0, -50, 86] astride
- grips: `barL` (power, on handlebar), `barR` (power, on handlebar)
- pivots: `wheelRSteer`, `wheelR`, `handlebar`, `wheelFSteer`, `wheelF`, `sidestand`

## padlock — padlock
- size 6 × 3 × 9 cm · place `surface` · 1 collider(s)
- states: `open: 0`
- anchors: `shackle` [0, 0, 7]
- grips: `body` (pinch)
- pivots: `shackle`

## phone — smartphone
- size 7.2 × 15 × 0.85 cm · place `surface` · 1 collider(s)
- states: `screen: "off"` · `ringing: false` · `caller: ""` · `t: 0`
- anchors: `top` [0, 0, 1]
- grips: `hold` (phone), `pinch` (pinch)

## pole — electric pole (PSC, 3 wires)
- size 160 × 20 × 900 cm · place `floor` · 1 collider(s)
- states: -
- anchors: `w1` [-66, 0, 866], `w3` [66, 0, 866], `w2` [0, 0, 890]

## police — police jeep (light bar)
- size 178 × 412 × 204 cm · place `floor` · 8 collider(s)
- states: `roll: 0` · `steer: 0` · `lights: false` · `siren: false` · `doorFR: 0` · `doorFL: 0` · `doorRR: 0` · `doorRL: 0`
- uses:
  - siren: true flashes the red / blue bar
- anchors: `outFR` [137, 38, 0] yaw -90, `outFL` [-137, 38, 0] yaw 90, `outRR` [137, -57, 0] yaw -90, `outRL` [-137, -57, 0] yaw 90, `boot` [0, -241, 0], `roofTop` [0, -67, 190]
- seats: `driver` [40, 16, 60] driver, `front` [-40, 16, 60], `rearR` [44, -66, 62], `rearM` [0, -66, 62], `rearL` [-44, -66, 62], `backR` [40, -153, 58], `backL` [-40, -153, 58]
- pivots: `doorFR`, `doorFL`, `doorRR`, `doorRL`, `steeringTilt`, `steeringWheel`, `wheelFRSteer`, `wheelFR`, `wheelFLSteer`, `wheelFL`, `wheelRRSteer`, `wheelRR`, `wheelRLSteer`, `wheelRL`, `spare`

## register — register book
- size 22 × 32 × 3 cm · place `surface` · 1 collider(s)
- states: `open: 0`
- anchors: `top` [0, 0, 3]
- grips: `hold` (power)
- pivots: `cover`

## roadsign — road sign on a post
- size 62 × 10 × 260 cm · place `floor` · 2 collider(s)
- states: -
- uses:
  - o.type: circle (speed limit, o.text '40') | stop | triangle (warning, o.text symbol) | info (blue / green board, o.text, o.bg)

## rock — rock (irregular, set into the ground)
- size 120 × 100 × 70 cm · place `ground` · 1 collider(s)
- states: -
- uses:
  - o.kind boulder | slab | pile; o.size cm; it is sunk ~30 % into the ground (its base is below z 0)
- anchors: `top` [0, 0, 54]

## room — room (any size, openings, roof)
- size 550 × 450 × 320 cm · place `floor` · 1 walkable surface(s) · 5 collider(s)
- states: `lights: false`
- uses:
  - doors door<i>, windows win<i>, shutters shutter<i> 0..1
  - lights on/off
  - anchors door<i>Out / In / Knock / Push, wall<S|N|E|W>, floor, corners
- anchors: `wallS` [0, -200, 15], `wallSOut` [0, -223, 15] yaw -180, `wallW` [-250, 0, 15] yaw 90, `wallWOut` [-273, 0, 15] yaw -90, `wallN` [0, 200, 15] yaw 180, `wallNOut` [0, 223, 15], `wallE` [250, 0, 15] yaw 270, `wallEOut` [273, 0, 15] yaw 90, `roof` [0, 0, NaN], `floor` [0, 0, 17], `cornerNE` [210, 160, 17] yaw 180, `cornerNW` [-210, 160, 17] yaw 180, `cornerSE` [210, -160, 17], `cornerSW` [-210, -160, 17]

## sack — grain sack (jute)
- size 56 × 36 × 30 cm · place `floor` · 1 collider(s)
- states: -
- anchors: `top` [0, 0, 27]

## shelf — open shelf rack
- size 80 × 34 × 160 cm · place `floor` · 1 collider(s)
- states: -
- anchors: `shelf1` [0, 2, 51], `shelf2` [0, 2, 101], `shelf3` [0, 2, 159], `top` [0, -1, 160]

## shutter — rolling shutter
- size 312 × 36 × 300 cm · place `wall` · 2 collider(s)
- states: `open: 0`
- uses:
  - lift by the bottom handles (open 0..1)
  - padlocks go on anchors lockL / lockR at the floor hasps
- anchors: `lockL` [-142, 10, 3], `lockR` [142, 10, 3], `front` [0, 55, 0] yaw 180
- grips: `handleL` (hook, on bar), `handleR` (hook, on bar)

## signboard — painted board on two posts
- size 190 × 10 × 220 cm · place `floor` · 3 collider(s)
- states: -

## standpost — public tap (stand post)
- size 50 × 50 × 90 cm · place `floor` · 2 collider(s)
- states: `open: 0`
- uses:
  - turn the T handle (open 0..1), water falls to the pad / a bucket on anchor 'under'
- anchors: `under` [0, 6, 8], `user` [0, 45, 0] yaw 180
- grips: `tap` (pinch, on spindle)
- pivots: `spindle`

## streetlight — street light (LED, single arm)
- size 40 × 200 × 780 cm · place `floor` · 1 collider(s)
- states: `on: false`
- anchors: `pool` [0, 192, 0]

## suv — SUV / jeep (7 seats)
- size 178 × 412 × 194 cm · place `floor` · 8 collider(s)
- states: `roll: 0` · `steer: 0` · `lights: false` · `siren: false` · `doorFR: 0` · `doorFL: 0` · `doorRR: 0` · `doorRL: 0`
- anchors: `outFR` [137, 38, 0] yaw -90, `outFL` [-137, 38, 0] yaw 90, `outRR` [137, -57, 0] yaw -90, `outRL` [-137, -57, 0] yaw 90, `boot` [0, -241, 0], `roofTop` [0, -67, 190]
- seats: `driver` [40, 16, 60] driver, `front` [-40, 16, 60], `rearR` [44, -66, 62], `rearM` [0, -66, 62], `rearL` [-44, -66, 62], `backR` [40, -153, 58], `backL` [-40, -153, 58]
- pivots: `doorFR`, `doorFL`, `doorRR`, `doorRL`, `steeringTilt`, `steeringWheel`, `wheelFRSteer`, `wheelFR`, `wheelFLSteer`, `wheelFL`, `wheelRRSteer`, `wheelRR`, `wheelRLSteer`, `wheelRL`, `spare`

## switchboard — switchboard
- size 32 × 6 × 16 cm · place `wall` · 1 collider(s)
- states: `sw: "0000"` · `fan: 0`
- uses:
  - press a switch: sw is a string of 0 / 1 (Indian switches: down = on)
  - turn the fan regulator (fan 0..5)
- grips: `sw0` (point, on sw0), `sw1` (point, on sw1), `sw2` (point, on sw2), `sw3` (point, on sw3)
- pivots: `sw0`, `sw1`, `sw2`, `sw3`, `fan`

## table — table
- size 100 × 60 × 75 cm · place `floor` · 5 collider(s)
- states: -
- anchors: `top` [0, 0, 75]

## tap — wall tap
- size 8 × 14 × 12 cm · place `wall` · 1 collider(s)
- states: `open: 0`
- anchors: `under` [0, 12, -75]
- grips: `tap` (pinch, on spindle)
- pivots: `spindle`

## taxi — taxi (yellow-black)
- size 168 × 382 × 160 cm · place `floor` · 8 collider(s)
- states: `roll: 0` · `steer: 0` · `lights: false` · `doorFR: 0` · `doorFL: 0` · `doorRR: 0` · `doorRL: 0`
- anchors: `outFR` [132, 34, 0] yaw -90, `outFL` [-132, 34, 0] yaw 90, `outRR` [132, -51, 0] yaw -90, `outRL` [-132, -51, 0] yaw 90, `boot` [0, -230, 0], `roofTop` [0, -36, 148]
- seats: `driver` [38, 14, 47] driver, `front` [-38, 14, 47], `rearR` [40, -64, 48], `rearM` [0, -64, 48], `rearL` [-40, -64, 48]
- pivots: `doorFR`, `doorFL`, `doorRR`, `doorRL`, `steeringTilt`, `steeringWheel`, `wheelFRSteer`, `wheelFR`, `wheelFLSteer`, `wheelFL`, `wheelRRSteer`, `wheelRR`, `wheelRLSteer`, `wheelRL`

## tree — tree (neem / banyan / palm / babool / dry)
- size 600 × 600 × 800 cm · place `ground` · 1 collider(s)
- states: -
- uses:
  - o.type neem | banyan | palm | babool | dry | mango; o.h height (cm); o.seed varies the shape
- anchors: `base` [0, 0, 0], `shade` [188, 0, 0] yaw -90

## truck — goods truck (Indian, painted)
- size 250 × 840 × 330 cm · place `floor` · 12 collider(s)
- states: `roll: 0` · `steer: 0` · `lights: false` · `brake: false` · `doorR: 0` · `doorL: 0` · `tailgate: 0`
- uses:
  - drive (roll / steer)
  - open cab doors doorR (driver) / doorL
  - drop the tailgate (tailgate 0..1)
  - sit: driver, cab2, cab3 (bench) or bed1..bed6 (in the cargo bed)
  - load things on anchor 'bed'
- anchors: `outR` [170, 300, 0] yaw -90, `outL` [-170, 300, 0] yaw 90, `tailgate` [0, -450, 0], `bed` [0, -77, 129]
- seats: `driver` [58, 288, 180] driver, `cab2` [0, 288, 180], `cab3` [-58, 288, 180], `bed1` [-90, 140, 129], `bed2` [-90, 20, 129], `bed3` [-90, -120, 129], `bed4` [90, 140, 129], `bed5` [90, 20, 129], `bed6` [90, -120, 129]
- pivots: `doorR`, `doorL`, `steeringTilt`, `steeringWheel`, `tailgate`, `wheelFRSteer`, `wheelFR`, `wheelFLSteer`, `wheelFL`, `wheelRRSteer`, `wheelRR`, `wheelRLSteer`, `wheelRL`

## tubelight — tube light on a wall batten
- size 124 × 8 × 8 cm · place `wall` · 1 collider(s)
- states: `on: true`

## tumbler — glass tumbler
- size 7 × 7 × 11 cm · place `surface` · 1 collider(s)
- states: `fill: 0.6` · `liquid: "#e8e2c8"`
- grips: `body` (power)

## van — van (one-box, sliding doors)
- size 150 × 350 × 185 cm · place `floor` · 8 collider(s)
- states: `roll: 0` · `steer: 0` · `lights: false` · `doorFR: 0` · `doorFL: 0` · `doorSR: 0` · `doorSL: 0`
- anchors: `outFR` [123, 37, 0] yaw -90, `outFL` [-123, 37, 0] yaw 90, `outSR` [123, -30, 0] yaw -90, `outSL` [-123, -30, 0] yaw 90, `boot` [0, -218, 0], `roofTop` [0, -41, 184]
- seats: `driver` [32, 44, 56] driver, `front` [-32, 44, 56], `midR` [40, -40, 54], `midM` [0, -40, 54], `midL` [-40, -40, 54], `backR` [36, -121, 54], `backL` [-36, -121, 54]
- pivots: `doorFR`, `doorFL`, `doorSR`, `doorSL`, `steeringTilt`, `steeringWheel`, `wheelFRSteer`, `wheelFR`, `wheelFLSteer`, `wheelFL`, `wheelRRSteer`, `wheelRR`, `wheelRLSteer`, `wheelRL`

## wallsign — shop / office sign on a wall
- size 200 × 6 × 60 cm · place `wall` · 1 collider(s)
- states: -

## woodchair — wooden chair
- size 46 × 46 × 88 cm · place `floor` · 6 collider(s)
- states: -
- anchors: `top` [0, 0, 45]
- seats: `seat` [0, 2, 45]

