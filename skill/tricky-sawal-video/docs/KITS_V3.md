# Engine v3 kit catalogue (generated)

Written by `engine/tools/kitdoc.mjs` from the live registry: every kit is built once and its card read back.
Run it again after adding or changing a kit. Units cm; kit frame: x right, y FRONT, z up, origin on the floor under the centre.
Place a kit: `W.kit(id, kind, { at: [x, y], yaw, st: {states}, o: {options} })` or on another kit's anchor: `{ on: [kitId, anchor, [right, fwd]] }`.

149 kits: `ambulance`, `ampoule`, `auto`, `bandageRoll`, `bed`, `bedside`, `bedsideLocker`, `bench`, `bicycle`, `bioBins`, `bottle`, `bpApparatus`, `bpDigital`, `bucket`, `bulb`, `bunk`, `bus`, `bush`, `car`, `casserole`, `chair`, `chaklaBelan`, `chimney`, `choppingBoard`, `chulha`, `clinic`, `cot`, `cottonBall`, `cottonRoll`, `counter`, `crate`, `crib`, `cup`, `desk`, `diwan`, `doctorDeskSet`, `drain`, `drum`, `dustbin`, `examBed`, `examLamp`, `extinguisher`, `eyeChart`, `firstaid`, `floorBed`, `foldBed`, `forceps`, `fort`, `fridge`, `fryPan`, `gasStove`, `gauze`, `glovesBox`, `glucometer`, `godown`, `handpump`, `hospitalBed`, `house`, `hut`, `hydrant`, `induction`, `injectionTray`, `instrumentTrolley`, `ivStand`, `jars`, `jug`, `kadhai`, `kettle`, `kidneyTray`, `knife`, `kulhad`, `ladle`, `lantern`, `lota`, `lpg`, `mala`, `malaRack`, `manhole`, `masalaDabba`, `maskBox`, `matka`, `medCabinet`, `microwave`, `milestone`, `mixer`, `mosquitoNet`, `motorbike`, `nebulizer`, `otoscope`, `oximeter`, `oxygenCylinder`, `padlock`, `palna`, `pateela`, `patientMonitor`, `phone`, `plateRack`, `pole`, `police`, `pressureCooker`, `privacyScreen`, `reflexHammer`, `register`, `roadsign`, `rock`, `room`, `rxPad`, `sack`, `sanitizer`, `saucepan`, `scissors`, `sharpsBox`, `shelf`, `shutter`, `signboard`, `silBatta`, `spiceShelf`, `standpost`, `stepStool`, `streetlight`, `stretcher`, `suv`, `switchboard`, `syringe`, `syrup`, `table`, `tabletStrip`, `tap`, `tawa`, `taxi`, `thali`, `thermometer`, `tiffin`, `tongueDepressor`, `torch`, `tourniquet`, `tree`, `truck`, `tubelight`, `tumbler`, `van`, `vegBasket`, `vial`, `wallsign`, `waterFilter`, `weighScale`, `wheelchair`, `woodchair`, `xrayViewer`

## ambulance — ambulance (van, stretcher, beacon)
- size 150 × 350 × 195 cm · place `floor` · 8 collider(s)
- states: `roll: 0` · `steer: 0` · `lights: false` · `siren: false` · `doorFR: 0` · `doorFL: 0` · `doorSR: 0` · `doorSL: 0`
- anchors: `outFR` [123, 37, 0] yaw -90, `outFL` [-123, 37, 0] yaw 90, `outSR` [123, -30, 0] yaw -90, `outSL` [-123, -30, 0] yaw 90, `boot` [0, -218, 0], `roofTop` [0, -41, 184], `stretcher` [22, -80, 65] yaw 180
- seats: `driver` [32, 44, 56] driver, `front` [-32, 44, 56], `attendant` [-50, -43, 52]
- pivots: `doorFR`, `doorFL`, `doorSR`, `doorSL`, `steeringTilt`, `steeringWheel`, `wheelFRSteer`, `wheelFR`, `wheelFLSteer`, `wheelFL`, `wheelRRSteer`, `wheelRR`, `wheelRLSteer`, `wheelRL`

## ampoule — glass ampoule
- size 1.4 × 1.4 × 6 cm · place `surface` · 1 collider(s)
- states: -
- anchors: `top` [0, 0, 6]
- grips: `hold` (pinch)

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

## bandageRoll — crepe / gauze bandage roll
- size 6 × 6 × 6 cm · place `surface` · 1 collider(s)
- states: -
- anchors: `top` [0, 0, 6]
- grips: `hold` (pinch)

## bed — bed (kid / single / double / queen / king; wood / carved / metal / box) made up
- size 137 × 205 × 100 cm · place `floor` · 2 collider(s)
- states: -
- anchors: `top` [0, 0, 48], `head` [0, 69, 58]
- seats: `edge` [59, 0, 48]

## bedside — bedside table: drawer, lamp (on), water glass
- size 42 × 38 × 95 cm · place `floor` · 1 collider(s)
- states: `lamp: true`
- anchors: `top` [6, 6, 52]

## bedsideLocker — bedside locker (drawer, cupboard, top)
- size 44 × 42 × 80 cm · place `floor` · 1 collider(s)
- states: `drawer: 0`
- anchors: `top` [0, 0, 80]
- pivots: `drawerP`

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

## bioBins — bio-medical waste bins (yellow, red, blue/white, black; pedal lids)
- size 150 × 40 × 60 cm · place `floor` · 1 collider(s)
- states: `open: ""`
- pivots: `lid_yellow`, `lid_red`, `lid_blue`, `lid_black`

## bottle — plastic bottle with liquid
- size 8 × 8 × 27 cm · place `surface` · 1 collider(s)
- states: `fill: 0.9` · `liquid: "#a06a2a"` · `cap: true`
- anchors: `mouth` [0, 0, 25], `top` [0, 0, 27]
- grips: `body` (power), `neck` (power)

## bpApparatus — BP apparatus (mercury sphygmomanometer, cuff, bulb)
- size 14 × 40 × 6 cm · place `surface` · 1 collider(s)
- states: `open: 1` · `mmHg: 0`
- anchors: `top` [0, 0, 5]
- grips: `bulb` (power)
- pivots: `lid`

## bpDigital — digital BP monitor (cuff, reading)
- size 12 × 14 × 6 cm · place `surface` · 1 collider(s)
- states: `on: true` · `sys: 128` · `dia: 84` · `pulse: 76`
- anchors: `top` [0, 0, 5]

## bucket — plastic bucket with handle
- size 32 × 32 × 34 cm · place `floor` · 1 collider(s)
- states: `fill: 0.5`
- grips: `handle` (hook)
- pivots: `handle`

## bulb — hanging bulb
- size 8 × 8 × 60 cm · place `hang` · 1 collider(s)
- states: `on: true`

## bunk — bunk bed: two decks, ladder, guard rail
- size 100 × 200 × 170 cm · place `floor` · 2 collider(s)
- states: -
- anchors: `top` [0, 0, 40], `head` [0, 69, 50], `top2` [0, 0, 134], `head2` [0, 69, 144]
- seats: `edge` [36, 0, 40]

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

## casserole — hotcase / casserole (rotis inside, lid)
- size 26 × 22 × 14 cm · place `surface` · 1 collider(s)
- states: `open: 0`
- grips: `lid` (pinch, on lid)
- pivots: `lid`

## chair — plastic chair (monobloc)
- size 54 × 52 × 84 cm · place `floor` · 6 collider(s)
- states: -
- anchors: `top` [0, 2, 46]
- seats: `seat` [0, 2, 46]

## chaklaBelan — chakla-belan: dough ball -> rolled roti (state roll 0..1, rolling)
- size 34 × 26 × 6 cm · place `surface` · 1 collider(s)
- states: `roll: 0` · `rolling: false`
- grips: `belanL` (power, on belan), `belanR` (power, on belan)
- pivots: `belan`

## chimney — kitchen chimney (hood + duct, lights)
- size 90 × 50 × 100 cm · place `floor` · 1 collider(s)
- states: `light: true` · `fan: 0`

## choppingBoard — chopping board: onion, tomato, chopped pile
- size 36 × 24 × 6 cm · place `surface` · 1 collider(s)
- states: -
- anchors: `top` [0, 0, 2]
- grips: `hold` (power)

## chulha — mud chulha (two mouths), firewood, fire, smoke
- size 70 × 40 × 24 cm · place `floor` · 1 collider(s)
- states: `fire: 0.8`
- anchors: `potL` [-16, 0, 25], `potR` [16, 0, 25], `blow` [0, 24, 6]
- pivots: `fireL`, `fireR`, `smoke`

## clinic — roadside clinic (room + sign)
- size 560 × 460 × 400 cm · place `floor` · 2 walkable surface(s) · 14 collider(s)
- states: `lights: true` · `door0: 0` · `win0: 1`
- anchors: `door0Out` [-140, -293, 23], `door0In` [-140, -130, 15] yaw -180, `door0Knock` [-155, -224, 150], `door0Push` [-172, -221, 115], `wallS` [0, -200, 15], `wallSOut` [0, -223, 15] yaw -180, `wallW` [-250, 0, 15] yaw 90, `wallWOut` [-273, 0, 15] yaw -90, `wallN` [0, 200, 15] yaw 180, `wallNOut` [0, 223, 15], `wallE` [250, 0, 15] yaw 270, `wallEOut` [273, 0, 15] yaw 90, `roof` [0, 0, 320], `floor` [0, 0, 17], `cornerNE` [210, 160, 17] yaw 180, `cornerNW` [-210, 160, 17] yaw 180, `cornerSE` [210, -160, 17], `cornerSW` [-210, -160, 17]
- pivots: `door0`, `win0a`, `win0b`, `win1a`, `win1b`

## cot — charpai (rope cot) with durrie and pillow; sizes single / wide / child / double
- size 96 × 196 × 50 cm · place `floor` · 5 collider(s)
- states: -
- anchors: `top` [0, 0, 45], `head` [0, 69, 54]
- seats: `edge` [32, 0, 44]

## cottonBall — cotton swab ball
- size 2 × 2 × 1.5 cm · place `surface` · 1 collider(s)
- states: -
- anchors: `top` [0, 0, 2]

## cottonRoll — absorbent cotton roll
- size 8 × 8 × 8 cm · place `surface` · 1 collider(s)
- states: -
- anchors: `top` [0, 0, 8]
- grips: `hold` (power)

## counter — kitchen platform: granite top, cabinets, tiled wall, steel sink with tap
- size 240 × 62 × 85 cm · place `floor` · 3 collider(s)
- states: `water: false`
- anchors: `sink` [70, 0, 66], `top` [-38, 4, 85], `stove` [-16, 0, 85], `stand` [0, 53, 0]
- grips: `tap` (pinch)
- pivots: `door0`, `door1`, `door2`, `door3`, `tapLever`

## crate — plastic crate
- size 55 × 38 × 30 cm · place `floor` · 1 collider(s)
- states: -
- anchors: `top` [0, 0, 30]

## crib — baby crib: slats, a front side that drops, a turning mobile
- size 70 × 130 × 110 cm · place `floor` · 1 collider(s)
- states: `side: 0` · `mobile: true`
- anchors: `top` [0, 0, 50], `head` [0, 47, 55]
- pivots: `side`, `mobile`

## cup — chai cup and saucer
- size 14 × 14 × 8 cm · place `surface` · 1 collider(s)
- states: `fill: 0.8` · `liquid: "#b07a4a"` · `steam: 0.4`
- grips: `handle` (pinch)
- pivots: `steam`

## desk — office desk with drawers
- size 120 × 62 × 76 cm · place `floor` · 4 collider(s)
- states: -
- anchors: `top` [0, 0, 76], `phoneSpot` [36, -10, 76], `registerSpot` [-14, -4, 76], `worker` [0, -52, 0], `visitor` [0, 62, 0] yaw 180

## diwan — low wooden diwan with a printed cover and round bolsters
- size 90 × 195 × 45 cm · place `floor` · 1 collider(s)
- states: -
- anchors: `top` [0, 0, 42], `head` [0, 65, 52]
- seats: `edge` [25, 0, 42], `edge2` [25, -50, 42]

## doctorDeskSet — doctor's desk set (BP apparatus, Rx pad, thermometer, oximeter, torch, sanitizer, tablets)
- size 90 × 50 × 22 cm · place `surface` · 1 collider(s)
- states: -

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

## examBed — examination couch (back rest lifts, paper roll)
- size 62 × 186 × 72 cm · place `floor` · 1 collider(s)
- states: `back: 0.3` · `paper: true`
- anchors: `top` [0, -20, 72], `head` [0, 73, 80]
- seats: `edge` [15, -20, 72]
- pivots: `back`

## examLamp — examination lamp (gooseneck on castor stand)
- size 50 × 50 × 160 cm · place `floor` · 1 collider(s)
- states: `on: false`

## extinguisher — fire extinguisher (ABC 6 kg)
- size 26 × 22 × 62 cm · place `floor` · 1 collider(s)
- states: `pin: "in"` · `spray: 0`
- uses:
  - pull the pin (pin: out)
  - aim the hose and squeeze (spray 0..1: hose comes off its clip, powder cloud)
- grips: `carry` (hook), `squeeze` (power), `hose` (power)
- pivots: `lever`

## eyeChart — Snellen eye chart (wall; Latin or Devanagari)
- size 40 × 1 × 70 cm · place `wall` · 1 collider(s)
- states: -
- anchors: `front` [0, 1, 35]

## firstaid — first-aid box
- size 34 × 18 × 22 cm · place `surface` · 1 collider(s)
- states: `open: 0`
- grips: `handle` (hook)
- pivots: `lid`

## floorBed — floor bed: durrie, gadda, pillow, razai (village / guest bed)
- size 110 × 200 × 16 cm · place `floor` · 1 collider(s)
- states: -
- anchors: `top` [0, 0, 12], `head` [0, 75, 22]
- seats: `edge` [34, 0, 12]

## foldBed — folding nivar bed (steel frame, cotton tape): fold 0 open .. 1 folded on its wheels
- size 80 × 190 × 45 cm · place `floor` · 1 collider(s)
- states: `fold: 0`
- anchors: `top` [0, 0, 43], `head` [0, 71, 52]
- seats: `edge` [28, 0, 42]
- pivots: `headHalf`, `footHalf`, `legsH`, `legsF`

## forceps — forceps (tweezers)
- size 1.5 × 14 × 0.8 cm · place `surface` · 1 collider(s)
- states: -
- anchors: `top` [0, 0, 1]
- grips: `hold` (pinch)

## fort — hill fort (walls, bastions, gate, palace)
- size 6000 × 4600 × 1500 cm · place `ground` · 17 walkable surface(s) · 60 collider(s)
- states: `gate: 0` · `flags: true`
- uses:
  - enter
  - climb
  - look out
- anchors: `bastion1` [-3000, 2300, 1076] yaw -52.52382043863863, `bastion2` [3000, 2300, 1076] yaw 52.52382043863863, `bastion3` [3000, -2300, 1076] yaw 127.47617956136138, `bastion4` [-3000, -2300, 1076] yaw -127.47617956136138, `bastion5` [0, -2300, 1076] yaw 180, `bastion6` [-3000, 0, 1076] yaw -90, `bastion7` [3000, 0, 1076] yaw 90, `stairFoot` [-870, 2065, 0] yaw -90, `stairTop` [-2330, 2200, 950], `palaceDoor` [0, -150, 0] yaw 180, `palaceIn` [0, -930, 64], `palaceRoof` [0, -450, 746], `gateOut` [0, 3240, 0] yaw 180, `gateIn` [0, 1760, 0] yaw 180, `court` [0, 0, 0] yaw 180, `rampart` [1500, 2160, 950]
- pivots: `gateL`, `gateR`, `flagL`, `flagR`

## fridge — single-door fridge (door opens, light, shelves full)
- size 60 × 66 × 160 cm · place `floor` · 1 collider(s)
- states: `door: 0`
- anchors: `top` [0, 0, 160], `shelf1` [0, -2, 42], `stand` [-10, 61, 0]
- grips: `handle` (power, on door)
- pivots: `door`

## fryPan — non-stick frying pan (omelette)
- size 44 × 26 × 6 cm · place `surface` · 1 collider(s)
- states: `food: "omelette"`
- anchors: `top` [0, 0, 1]
- grips: `handle` (power)

## gasStove — gas stove (2 / 3 burners; flames, knobs)
- size 72 × 38 × 12 cm · place `surface` · 1 collider(s)
- states: `on: [0,0,0]`
- anchors: `burner1` [-17, -2, 13], `burner2` [17, -2, 13]
- grips: `knob1` (pinch), `knob2` (pinch)
- pivots: `flame0`, `knob0`, `flame1`, `knob1`

## gauze — gauze pads (packet)
- size 8 × 8 × 1 cm · place `surface` · 1 collider(s)
- states: -
- anchors: `top` [0, 0, 1]

## glovesBox — box of examination gloves
- size 24 × 12 × 9 cm · place `surface` · 1 collider(s)
- states: -
- anchors: `top` [0, 0, 9]

## glucometer — glucometer (strip, reading)
- size 6 × 9 × 2 cm · place `surface` · 1 collider(s)
- states: `mg: 112`
- anchors: `top` [0, 0, 2]
- grips: `hold` (phone)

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

## hospitalBed — hospital bed (back / knee rest, side rails, wheels)
- size 100 × 214 × 60 cm · place `floor` · 1 collider(s)
- states: `back: 0.35` · `knee: 0.1` · `rails: 1` · `sheet: "#eaf0f2"`
- anchors: `top` [0, -10, 68], `head` [0, 73, 82]
- seats: `edge` [32, -20, 66]
- pivots: `back`, `knee`, `foot`, `railL`, `railR`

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

## induction — induction cooktop (display, ring glows)
- size 30 × 36 × 7 cm · place `surface` · 1 collider(s)
- states: `on: 0` · `power: 1600`
- anchors: `top` [0, 4, 6]

## injectionTray — injection tray (syringes, vials, cotton, spirit)
- size 30 × 20 × 6 cm · place `surface` · 1 collider(s)
- states: -
- anchors: `top` [0, 0, 6]

## instrumentTrolley — instrument trolley (2 steel trays, castors)
- size 62 × 42 × 86 cm · place `floor` · 1 collider(s)
- states: -
- anchors: `top` [0, 0, 85], `low` [0, 0, 37]

## ivStand — IV stand with drip (bag or glass bottle, level, drip rate)
- size 56 × 56 × 200 cm · place `floor` · 1 collider(s)
- states: `fill: 0.8` · `drip: 1`
- anchors: `hook` [11, 0, 192], `lineEnd` [19, 30, 70]
- grips: `pole` (power)

## jars — storage dabbe in a row, labelled (chawal / dal / aata / cheeni)
- size 60 × 14 × 24 cm · place `surface` · 1 collider(s)
- states: -
- anchors: `top` [0, 0, 22]

## jug — steel water jug
- size 18 × 13 × 22 cm · place `surface` · 1 collider(s)
- states: -
- grips: `handle` (power)

## kadhai — kadhai (iron wok, two handles; sabzi sizzles)
- size 40 × 32 × 10 cm · place `surface` · 1 collider(s)
- states: `food: "#c9802a"` · `fill: 0.6` · `sizzle: 0`
- anchors: `in` [0, 0, 3]
- grips: `handleR` (hook), `handleL` (hook)
- pivots: `food`, `steam`

## kettle — electric kettle (boils, steam, light)
- size 22 × 16 × 24 cm · place `surface` · 1 collider(s)
- states: `boil: 0`
- grips: `handle` (power)
- pivots: `steam`

## kidneyTray — kidney tray (steel)
- size 26 × 14 × 4 cm · place `surface` · 1 collider(s)
- states: -
- anchors: `in` [0, 0, 0], `top` [0, 0, 4]
- grips: `hold` (pinch)

## knife — kitchen knife
- size 30 × 4 × 2 cm · place `surface` · 1 collider(s)
- states: -
- grips: `handle` (power)

## kulhad — kulhad (clay chai cup)
- size 8 × 8 × 9 cm · place `surface` · 1 collider(s)
- states: `fill: 0.8`
- grips: `body` (power)

## ladle — kitchen tool: karchi (ladle) / palta (spatula) / jhara (skimmer) / chamcha (spoon) - o.type
- size 36 × 9 × 4 cm · place `surface` · 1 collider(s)
- states: -
- grips: `handle` (power)

## lantern — hurricane lantern
- size 18 × 18 × 30 cm · place `surface` · 1 collider(s)
- states: `on: true`
- grips: `handle` (hook)

## lota — lota (brass / copper water pot)
- size 12 × 12 × 15 cm · place `surface` · 1 collider(s)
- states: `fill: 0.7`
- anchors: `mouth` [0, 0, 15]
- grips: `body` (power)

## lpg — LPG cylinder (14.2 kg)
- size 32 × 32 × 66 cm · place `floor` · 1 collider(s)
- states: `regulator: "off"`
- grips: `collar` (hook)

## mala — mala / garland / necklace lying, hanging or in a bowl (physics-settled)
- size 20 × 20 × 3 cm · place `surface` · 0 collider(s)
- states: -
- anchors: `guru` [3, 1, 1], `top` [0, 0, 1]
- grips: `pick` (pinch)

## malaRack — peg board with malas hanging (shop / puja room)
- size 60 × 6 × 70 cm · place `wall` · 1 collider(s)
- states: -

## manhole — manhole cover
- size 70 × 70 × 2 cm · place `ground` · 1 collider(s)
- states: -

## masalaDabba — masala dabba: 7 spice katoris, spoon, lid
- size 24 × 24 × 8 cm · place `surface` · 1 collider(s)
- states: `open: 1`
- grips: `rim` (rim)
- pivots: `lid`

## maskBox — box of surgical masks
- size 19 × 10 × 9 cm · place `surface` · 1 collider(s)
- states: -
- anchors: `top` [0, 0, 9]

## matka — clay water pot (matka) on a ring
- size 42 × 42 × 50 cm · place `surface` · 1 collider(s)
- states: -
- anchors: `mouth` [0, 0, 46]
- grips: `neck` (power)

## medCabinet — medicine cabinet (glass doors, bottles and boxes)
- size 80 × 36 × 180 cm · place `floor` · 1 collider(s)
- states: `open: 0`
- anchors: `top` [0, 0, 180]
- pivots: `door-1`, `door1`

## microwave — microwave (door, turntable, timer display)
- size 48 × 36 × 28 cm · place `surface` · 1 collider(s)
- states: `door: 0` · `on: 0` · `t: 90`
- anchors: `top` [0, 0, 28], `inside` [-6, 0, 5]
- grips: `handle` (power, on door)
- pivots: `plate`, `door`

## milestone — kilometre stone (milestone)
- size 46 × 22 × 66 cm · place `ground` · 1 collider(s)
- states: -
- anchors: `top` [0, 0, 66], `sitOn` [0, 0, 60]

## mixer — mixer grinder (jar spins, shakes)
- size 24 × 22 × 42 cm · place `surface` · 1 collider(s)
- states: `on: 0` · `content: "#d9c07a"`
- grips: `knob` (pinch), `lid` (power)
- pivots: `knob`, `jar`, `swirl`

## mosquitoNet — mosquito net hung over a bed from four strings (tucked / loose)
- size 140 × 200 × 200 cm · place `floor` · 1 collider(s)
- states: -
- anchors: `top` [0, 0, 48]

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

## nebulizer — nebulizer (compressor, cup, mask)
- size 24 × 18 × 12 cm · place `surface` · 1 collider(s)
- states: `on: false`
- anchors: `top` [0, 0, 10]

## otoscope — otoscope (ear scope)
- size 3 × 16 × 3 cm · place `surface` · 1 collider(s)
- states: -
- anchors: `top` [0, 0, 3]
- grips: `hold` (power)

## oximeter — fingertip pulse oximeter (SpO2, pulse)
- size 4 × 6 × 3.4 cm · place `surface` · 1 collider(s)
- states: `spo2: 98` · `pulse: 78`
- anchors: `top` [0, 0, 3]
- grips: `hold` (pinch)

## oxygenCylinder — oxygen cylinder on trolley (gauge, flow, humidifier, mask)
- size 40 × 40 × 150 cm · place `floor` · 1 collider(s)
- states: `on: true` · `flow: 4` · `pressure: 0.75`
- anchors: `maskAt` [20, 30, 80]
- grips: `rail` (power)

## padlock — padlock
- size 6 × 3 × 9 cm · place `surface` · 1 collider(s)
- states: `open: 0`
- anchors: `shackle` [0, 0, 7]
- grips: `body` (pinch)
- pivots: `shackle`

## palna — cradle: wooden palna swinging between posts, or a cloth jhula on a spring (state swing, degrees)
- size 70 × 110 × 110 cm · place `floor` · 1 collider(s)
- states: `swing: 8` · `period: 90`
- anchors: `top` [0, 0, 41], `head` [0, 31, 46], `rock` [27, 0, 60]
- pivots: `cradle`

## pateela — steel pateela (pot) with lid: lid on / ajar / off; boils
- size 26 × 26 × 20 cm · place `surface` · 1 collider(s)
- states: `lid: "on"` · `boil: 0` · `liquid: "#e2c25a"` · `fill: 0.6`
- anchors: `top` [0, 0, 16]
- grips: `rim` (rim), `lid` (pinch, on lid)
- pivots: `bubbles`, `lid`, `steam`

## patientMonitor — patient monitor (ECG, SpO2, BP; trace runs)
- size 36 × 30 × 140 cm · place `floor` · 1 collider(s)
- states: `on: true` · `hr: 82` · `spo2: 97` · `sys: 120` · `dia: 80` · `temp: 98.6` · `flat: false`
- anchors: `top` [0, -2, 133]

## phone — smartphone
- size 7.2 × 15 × 0.85 cm · place `surface` · 1 collider(s)
- states: `screen: "off"` · `ringing: false` · `caller: ""` · `t: 0`
- anchors: `top` [0, 0, 1]
- grips: `hold` (phone), `pinch` (pinch)

## plateRack — steel plate rack: plates, glasses, spoon stand
- size 60 × 26 × 50 cm · place `surface` · 1 collider(s)
- states: -
- anchors: `top` [0, 0, 48]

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

## pressureCooker — pressure cooker (whistle: weight lifts, steam jet)
- size 40 × 24 × 24 cm · place `surface` · 1 collider(s)
- states: `whistle: 0` · `steam: 0`
- anchors: `top` [0, 0, 18]
- grips: `handle` (power)
- pivots: `weight`, `jet`

## privacyScreen — folding privacy screen (3 panels on wheels)
- size 180 × 40 × 170 cm · place `floor` · 1 collider(s)
- states: `fold: 0.25`
- pivots: `hinge-1`, `hinge1`

## reflexHammer — reflex hammer
- size 5 × 18 × 2.4 cm · place `surface` · 1 collider(s)
- states: -
- anchors: `top` [0, 0, 2]
- grips: `hold` (power)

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

## rxPad — prescription pad + pen (Rx header)
- size 16 × 22 × 1.2 cm · place `surface` · 1 collider(s)
- states: -
- anchors: `top` [0, 0, 1]
- grips: `hold` (pinch)

## sack — grain sack (jute)
- size 56 × 36 × 30 cm · place `floor` · 1 collider(s)
- states: -
- anchors: `top` [0, 0, 27]

## sanitizer — hand sanitizer pump bottle (500 ml)
- size 7 × 7 × 22 cm · place `surface` · 1 collider(s)
- states: -
- anchors: `top` [0, 0, 22]
- grips: `hold` (power)

## saucepan — chai saucepan (handle; chai boils up)
- size 32 × 16 × 11 cm · place `surface` · 1 collider(s)
- states: `boil: 0` · `liquid: "#b07a4a"` · `fill: 0.6`
- anchors: `top` [0, 0, 9]
- grips: `handle` (power)
- pivots: `steam`

## scissors — scissors (bandage)
- size 6 × 14 × 0.8 cm · place `surface` · 1 collider(s)
- states: -
- anchors: `top` [0, 0, 1]
- grips: `hold` (pinch)

## sharpsBox — sharps container (needles)
- size 16 × 12 × 20 cm · place `surface` · 1 collider(s)
- states: -
- anchors: `top` [0, 0, 19]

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

## silBatta — sil-batta (grinding stone) with green chutney; state grind
- size 44 × 24 × 10 cm · place `floor` · 1 collider(s)
- states: `grind: false`
- anchors: `sit` [0, -34, 0]
- grips: `battaL` (power, on batta), `battaR` (power, on batta)
- pivots: `batta`

## spiceShelf — wall shelf of labelled jars (namak, haldi, mirch ...)
- size 70 × 16 × 40 cm · place `floor` · 1 collider(s)
- states: -
- anchors: `top` [0, 0, 141]

## standpost — public tap (stand post)
- size 50 × 50 × 90 cm · place `floor` · 2 collider(s)
- states: `open: 0`
- uses:
  - turn the T handle (open 0..1), water falls to the pad / a bucket on anchor 'under'
- anchors: `under` [0, 6, 8], `user` [0, 45, 0] yaw 180
- grips: `tap` (pinch, on spindle)
- pivots: `spindle`

## stepStool — two-step stool (for the couch)
- size 40 × 36 × 40 cm · place `floor` · 1 collider(s)
- states: -
- anchors: `top` [0, -9, 40], `step` [0, 8, 20]

## streetlight — street light (LED, single arm)
- size 40 × 200 × 780 cm · place `floor` · 1 collider(s)
- states: `on: false`
- anchors: `pool` [0, 192, 0]

## stretcher — stretcher trolley (ambulance / casualty)
- size 62 × 196 × 86 cm · place `floor` · 1 collider(s)
- states: `back: 0.15`
- anchors: `top` [0, -20, 83], `head` [0, 69, 90]
- pivots: `back`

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

## syringe — syringe (5 ml, plunger, needle cap)
- size 1.6 × 14 × 1.6 cm · place `surface` · 1 collider(s)
- states: `push: 0` · `cap: true`
- anchors: `top` [0, 0, 2]
- grips: `hold` (pinch)
- pivots: `plunger`

## syrup — syrup bottle with measuring cup (100 ml)
- size 6 × 6 × 15 cm · place `surface` · 1 collider(s)
- states: -
- anchors: `top` [0, 0, 15]
- grips: `hold` (power)

## table — table
- size 100 × 60 × 75 cm · place `floor` · 5 collider(s)
- states: -
- anchors: `top` [0, 0, 75]

## tabletStrip — tablet strip (blister, tablets pressed out)
- size 5 × 10.5 × 0.6 cm · place `surface` · 1 collider(s)
- states: `taken: 0`
- anchors: `top` [0, 0, 1]
- grips: `hold` (pinch)

## tap — wall tap
- size 8 × 14 × 12 cm · place `wall` · 1 collider(s)
- states: `open: 0`
- anchors: `under` [0, 12, -75]
- grips: `tap` (pinch, on spindle)
- pivots: `spindle`

## tawa — tawa (iron griddle) with roti: none / raw / cooking / puffed
- size 42 × 28 × 4 cm · place `surface` · 1 collider(s)
- states: `roti: "raw"` · `puff: 0`
- anchors: `top` [0, 0, 1]
- grips: `handle` (power)
- pivots: `roti`

## taxi — taxi (yellow-black)
- size 168 × 382 × 160 cm · place `floor` · 8 collider(s)
- states: `roll: 0` · `steer: 0` · `lights: false` · `doorFR: 0` · `doorFL: 0` · `doorRR: 0` · `doorRL: 0`
- anchors: `outFR` [132, 34, 0] yaw -90, `outFL` [-132, 34, 0] yaw 90, `outRR` [132, -51, 0] yaw -90, `outRL` [-132, -51, 0] yaw 90, `boot` [0, -230, 0], `roofTop` [0, -36, 148]
- seats: `driver` [38, 14, 47] driver, `front` [-38, 14, 47], `rearR` [40, -64, 48], `rearM` [0, -64, 48], `rearL` [-40, -64, 48]
- pivots: `doorFR`, `doorFL`, `doorRR`, `doorRL`, `steeringTilt`, `steeringWheel`, `wheelFRSteer`, `wheelFR`, `wheelFLSteer`, `wheelFL`, `wheelRRSteer`, `wheelRR`, `wheelRLSteer`, `wheelRL`

## thali — thali: dal, sabzi, rice, rotis, raita, achar, salad
- size 34 × 34 × 4 cm · place `surface` · 1 collider(s)
- states: `full: 1`
- anchors: `top` [0, 0, 1]
- grips: `rim` (rim)
- pivots: `food`

## thermometer — digital thermometer (shows temperature)
- size 2 × 13 × 1.2 cm · place `surface` · 1 collider(s)
- states: `temp: 98.6`
- anchors: `top` [0, 0, 1]
- grips: `hold` (pinch)

## tiffin — steel tiffin carrier (3 tiers, clip handle)
- size 16 × 14 × 30 cm · place `surface` · 1 collider(s)
- states: -
- grips: `handle` (hook)

## tongueDepressor — wooden tongue depressor
- size 1.8 × 15 × 0.2 cm · place `surface` · 1 collider(s)
- states: -
- anchors: `top` [0, 0, 0]
- grips: `hold` (pinch)

## torch — pen torch
- size 1.2 × 13 × 1.2 cm · place `surface` · 1 collider(s)
- states: -
- anchors: `top` [0, 0, 1]
- grips: `hold` (pinch)

## tourniquet — tourniquet strap (buckle)
- size 3 × 40 × 1 cm · place `surface` · 1 collider(s)
- states: -
- anchors: `top` [0, 0, 1]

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

## vegBasket — vegetable basket: potatoes, onions, tomatoes, chillies, coriander
- size 40 × 30 × 18 cm · place `surface` · 1 collider(s)
- states: -

## vial — injection vial (rubber stopper, aluminium seal)
- size 2.4 × 2.4 × 5 cm · place `surface` · 1 collider(s)
- states: -
- anchors: `top` [0, 0, 5]
- grips: `hold` (pinch)

## wallsign — shop / office sign on a wall
- size 200 × 6 × 60 cm · place `wall` · 1 collider(s)
- states: -

## waterFilter — water filter: steel gravity filter (2 pots, tap) or wall RO (style ro)
- size 34 × 34 × 70 cm · place `surface` · 1 collider(s)
- states: `tap: false`
- anchors: `glass` [0, 18, 0]
- grips: `tap` (pinch)

## weighScale — doctor's weighing scale (dial, height rod)
- size 36 × 44 × 200 cm · place `floor` · 2 collider(s)
- states: `kg: 0` · `rod: 0`
- anchors: `stand` [0, 4, 8]

## wheelchair — wheelchair (folding, wheels roll)
- size 64 × 100 × 92 cm · place `floor` · 1 collider(s)
- states: `roll: 0`
- anchors: `top` [0, 6, 48]
- seats: `seat` [0, 6, 48]
- grips: `handleR` (power), `handleL` (power)
- pivots: `wheelL`, `wheelR`

## woodchair — wooden chair
- size 46 × 46 × 88 cm · place `floor` · 6 collider(s)
- states: -
- anchors: `top` [0, 0, 45]
- seats: `seat` [0, 2, 45]

## xrayViewer — X-ray view box (wall, lights up, film)
- size 44 × 10 × 54 cm · place `wall` · 1 collider(s)
- states: `on: true` · `film: "chest"`
- anchors: `front` [0, 10, 26]

