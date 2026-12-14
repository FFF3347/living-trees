# Living Forest

A Three.js library and WebGL 2 studio for watching trees move in the wind. Follow a gust through a red maple, an English oak, a silver birch and a weeping willow, or isolate two leaves and inspect their contact in slow motion.

**[Grow a tree over 100 years](https://living-forest.vercel.app/)** · [Watch four crowns in the breeze](https://living-forest.vercel.app/forest.html?flight=drift) · [See two leaves collide](https://living-forest.vercel.app/lamina.html)

In **Growth**, choose a species, drag the year or press Space to pause. Wind keeps moving the leaves while the year is held. Press play at year 100 to start again. **Bare** reveals the branching pattern. **Explore** hands you the camera. The 15-second study compresses an illustrative century. [How the sapling grows](FOREST.md#growth-playback) · [Checks](evidence/README.md#growth)

![Red maple in the morning sun, rendered in WebGL 2](evidence/drift-maple.jpg)

## Run locally

```sh
git clone https://github.com/lovisdotio/living-trees.git
cd living-trees
python3 -m http.server 8072 --bind 127.0.0.1
```

[Growth](http://127.0.0.1:8072/forest.html?flight=growth) · [Four trees](http://127.0.0.1:8072/forest.html?flight=drift) · [Leaf mechanics](http://127.0.0.1:8072/lamina.html) · [Original studio](http://127.0.0.1:8072/index.html) · [Valley](http://127.0.0.1:8072/population.html)

The browser demos run directly from the checkout. To add trees to an existing Three.js scene, see the [library guide](FOREST.md) and the [minimal client](examples/minimal/). To run the Node tests, use `npm install` followed by `npm test`. The MP4 files and package archives mentioned below are local build outputs excluded from Git.

## Research behind the simulation

[Self-organizing tree models for image synthesis](https://wp.faculty.wmi.amu.edu.pl/Self.html) informed how shoots compete for light. [Windy Trees](https://geometry.stanford.edu/lgl_2024/papers/pnhbd-wtcsrfdtm-14/pnhbd-wtcsrfdtm-14.pdf) explores the interaction of tree structure and air flow. This implementation uses prescribed wind, branch springs and contact between folded blades. See [growth references](GROWTH.md) and [mechanics and limitations](#equations-and-scope).

## Grove

Each tree now has its own camera arc and bark relief from the root flare to the smaller branches. Select a name to study the wood in the same raking light. Press **B** for bare branches or **M** for the untextured relief.

| [Red maple](forest.html?flight=relief&species=maple&lighting=studio) | [English oak](forest.html?flight=relief&species=oak&lighting=studio) |
| --- | --- |
| ![Maple bark](evidence/wood-maple.jpg) | ![Corky oak plates](evidence/wood-oak.jpg) |
| [Silver birch](forest.html?flight=relief&species=birch&lighting=studio) | [Weeping willow](forest.html?flight=relief&species=willow&lighting=studio) |
| ![Birch bark with dark horizontal pores](evidence/wood-birch.jpg) | ![Long willow furrows](evidence/wood-willow.jpg) |

The new local film `dist/Living-Forest-Grove-4K60.mp4` follows the maple, six seconds of leaf mechanics, oak, birch and willow. It uses the same continuous breeze as Drift, with new framing for the three later trees and an instrumental score. [Reproduce the 34-second edit](evidence/README.md#grove) · [Inspect the geometry](FOREST.md#sculpted-wood)

## Drift Study

The full 34-second film is `dist/Living-Forest-Drift-Study-4K60.mp4`. It opens on a red maple. At 7 seconds the camera cuts to a [six-second study of two of its leaves](lamina.html). The film resumes with oak, birch and willow. [Timeline and film verification](evidence/README.md#drift-study)

**[Drift](forest.html?flight=drift)** brings the Glint light to four moving crowns under passing clouds. Over 28 seconds the camera moves from a full maple into its red leaves, draws back through oak branches, moves close to a birch and leaves the hanging shoots of a willow. Only one tree is drawn at a time.

Select [maple](forest.html?flight=drift&species=maple), [oak](forest.html?flight=drift&species=oak), [birch](forest.html?flight=drift&species=birch) or [willow](forest.html?flight=drift&species=willow) for a longer orbit. Choose **All trees** to resume the sequence. Hold the camera with Space, alternate skies with C, hide the controls with H or drag to take over.

The local 4K60 film is `dist/Living-Forest-Drift-4K60.mp4`. [Camera and playback checks](evidence/README.md#drift) · [Use the library](FOREST.md)

### Lamina

![Two maple leaves in sliding contact, with blade camber, a magnified section and hinge angles](evidence/drift-lamina.jpg)

**[Lamina](lamina.html)** isolates two leaves on the red maple for six seconds. Watch the folded triangles acquire their contours, veins and colour. The mint ring marks the point where the solver found contact. The side view and its enlarged section show when the edges touch, slide and separate. The two traces record the angle of each blade at its hinge.

Select **Loop contact** to replay the approach and release at quarter speed. Drag the time slider, use the arrow keys to step, Space to pause and H to hide the controls. The earlier French film remains in `dist/Living-Forest-Lamina-4K60.mp4`. The English chapter shows a curved, denser surface with leaf shadows, centreline camber in millimetres and sliding contact. [Reproduce the shot](evidence/README.md#lamina) · [Read the surfaces in your own scene](FOREST.md#leaf-snapshots-and-cross-sections)

### Glint

**[Glint](forest.html?flight=glint)** opens on a red maple. As the camera arcs towards the leaves, it slows to let you see the wind travel from branch to branch. Shafts of sunlight and drifting pollen follow gaps in the moving crown. [Hold the camera near the leaves](forest.html?flight=glint&t=7&hold) or [start with clouds](forest.html?flight=glint&clouds). Press Space to hold or resume, C to switch skies and H to hide the controls. Select maple, oak, birch or willow from the tree menu.

The local 14-second film `dist/Living-Forest-Glint-4K60.mp4` follows one maple in a single shot. [Measurements and film checks](evidence/README.md#glint) · [Use the lighting and wind in your scene](FOREST.md#backlight-and-pollen)

### Sunlit

**[Sunlit](forest.html?flight=sunlit)** brings the camera up to the leaves in a continuous breeze. The low sun comes through the gaps between the branches. [Start with clouds](forest.html?flight=sunlit&clouds). Press C to change the sky at any point, Space to hold the camera and H to hide the controls. Select an [oak](forest.html?flight=sunlit&species=oak), [birch](forest.html?flight=sunlit&species=birch), [willow](forest.html?flight=sunlit&species=willow) or [maple](forest.html?flight=sunlit&species=maple).

The local 22-second films `dist/Living-Forest-Sunlit-4K60.mp4` and `dist/Living-Forest-Sunlit-Clouds-4K60.mp4` share the same camera, weather and stereo soundtrack. [Camera and rendering checks](evidence/README.md#sunlit) · [Optional clouds in your own scene](FOREST.md#clouds)

### Breeze

**[Breeze](forest.html?flight=breeze)** circles the tree in a continuous wind. The camera approaches the lower forks, then pulls back for the full crown. Choose an [oak](forest.html?flight=breeze&species=oak), [birch](forest.html?flight=breeze&species=birch), [willow](forest.html?flight=breeze&species=willow) or [maple](forest.html?flight=breeze&species=maple). Space holds the camera, S slows the movement and H hides the controls.

The 22-second film `dist/Living-Forest-Breeze-4K60.mp4` follows the same turn across four trees. The [interactive flight](forest.html?flight=breeze) completes each lap on the selected species. [Camera, motion and timing](evidence/README.md#breeze)

### Gale

[The earlier Gale shot](forest.html?flight=gale) uses exaggerated trunk flexibility. The 18-second film `dist/Living-Forest-Gale-4K60.mp4` follows a maple, oak, birch and willow through two opposing gusts each. [Motion measurements and replay](evidence/README.md#gale)

The library accepts `tree.configure({trunkFlex: 3})` to soften the trunk while leaving the root joint and branch springs unchanged. The default is 1. [API and install](FOREST.md)

### Quartet

[Red maple](forest.html?flight=orbit) · [Silver birch](forest.html?flight=orbit&species=birch) · [English oak](forest.html?flight=orbit&species=oak) · [Weeping willow](forest.html?flight=orbit&species=willow) · [Storm](forest.html?flight=storm&species=willow)

**Quartet** follows four trees in a single 2 min 08 s film. Each has a 12-second orbit and a 12-second pass close to a spray of leaves. The last 32 seconds show all four crowns bending and recovering in a storm. The local 4K60 files are `dist/Living-Forest-Quartet-4K60.mp4` and `dist/Living-Forest-Squall-4K60.mp4`. The second file contains the storm alone.

In [Orbit](forest.html?flight=orbit), choose a tree to start its two camera moves. Select Storm for the same tree in high wind, or Orbit to return. Press Space to hold the camera as the wind continues. Drag to take over, S for quarter speed and H to hide the controls. [Camera and film checks](evidence/README.md)

### [Rustle](forest.html?flight=canopy)

The 30-second shot follows the crown as the wind turns four times. Watch the outer leaves during the lull around five seconds. Small pockets of moving air travel through the tree, and individual blades flex and twist on their petioles. Space holds the view while the wind continues. Choose Leaves to inspect a single blade.

The local film is `dist/Living-Forest-Rustle-4K60.mp4`. [Replay the earlier Crosswind motion](forest.html?flight=canopy&leafBreeze=0) with the same camera and gusts, or [inspect the motion measurements](evidence/README.md). The library exposes the new behaviour through `new TreeSimulation({leafBreeze: 1})` and `tree.configure({leafBreeze: 1})`.

[Leaves in the wind](forest.html?flight=leaves) · [Weeping willow on a slope](forest.html?flight=leaves&species=willow&ground&slope&lighting=gold) · [Ground checks and film measurements](evidence/README.md)

The earlier Folios shot follows a single moving maple leaf. Watch its folded triangles, cutout, veins and pigment, then follow it into the wind. Use the species menu to try the same shot on an English oak, silver birch or weeping willow. Ground follows the lowest willow spray. Space holds the shot, S slows the motion, H hides the controls. The local 4K film is `dist/Living-Forest-Folios-4K.mp4`.

[First Sun](forest.html?flight=branches&lighting=dawn) · [Compare the seven lights on the same moving maple](forest.html?flight=branches&lighting=dawn&t=27&hold&lightsPanel) · [Use the light in another scene](FOREST.md#clear-sky-lighting)

Press I to choose the light. Right-drag across the sky to aim the sun or moon. H hides the controls. The clear atmosphere, daylight colours and film curve come from Cloud Lab. Moving leaves and wood cast the shadows that shape the shafts. The local film is `dist/Living-Forest-First-Sun-4K.mp4`.

[Follow a branch under studio lights](forest.html?flight=branches&lighting=studio) · [Compare seven views](evidence/branches.html) · [Read the growth studies](GROWTH.md)

The branch camera follows the lowest scaffold branch from its collar to a leafy fork and pulls back to the entire maple. Press B to inspect the bare structure and M to remove the bark textures. The locally rendered film is `dist/Living-Forest-Branches-UHD.mp4`. The same curves and buds are part of the reusable `treeView` in `dist/living-forest-1.18.0.tgz`.

[Study the wood under a raking light](forest.html?flight=relief). The camera follows the fissures to the first fork, descends into the roots and pulls back to the whole maple. Press M to strip the colour and fine normal maps off the wood. Drag to take over or press H for a clean frame. [Compare the same three camera positions before and after](evidence/relief.html).

The local film `dist/Living-Forest-Relief-4K.mp4` follows the wood. `dist/Living-Forest-Relief-160mm.stl` is a closed, level-ended section of the lower stem in millimetres. The [bark photographs](forest/assets/README.md) are from Rob Tuytel and Poly Haven under CC0.

[Follow the wind through an entire maple](forest.html?flight=wind). A 30-second shot starts on a leaf, passes a fork and rises over the crown. All 42,438 blades bend and twist on 6,088 moving spans. Up to 72 nearby blades share the detailed contact solver from the branch study. Drag to take over, click for a gust, press S for quarter speed or L to stay with a leaf. The new UHD render of that path is `dist/Living-Forest-Bark-4K.mp4`. The earlier `dist/Living-Forest-Crown-4K.mp4` is preserved.

[Watch two maple leaves meet and release](branch.html?shot=dance). All 513 leaves of the branch respond to the wind. Drag to orbit, press S for quarter speed or use the period key to step one frame at a time. Press 3 to watch the tips slide past each other on a second pair. [Compare disks and flexible blades](branch.html?shot=side&compare) with a shared camera and wind.

The local 4K60 film `dist/Living-Forest-Release-4K.mp4` follows the first pair. `dist/Living-Forest-Dance-4K.mp4` compares the second pair under the 1.4.0 surface solver on the left and 1.5.0 on the right. [See the measurements](evidence/README.md) for the gust at 9 seconds.

[![Acer rubrum in the wind](evidence/gusts-leaf.jpg)](forest.html)

The maple uses 16 distinct blade contours, with fine branching veins, patches of autumn pigment, curled teeth and small holes that cast through the shadow map. The [close view of the fork](evidence/relief.html) shows the wood passing into a branch collar. The camera renders directly at display density up to a UHD pixel budget. The previous 4K wind study remains in `dist/Living-Forest-Gusts-4K.mp4`.

Explore opens the mechanics panel, where you can change species, scrub through 100 years of growth and inspect two contacting leaves. H hides the controls. [Start on the original 24-second camera path](forest.html?flight=classic).

[JavaScript API](FOREST.md) · [TypeScript](forest/index.d.ts) · [Standalone example](examples/minimal/main.js) · [Tests and timings](evidence/README.md) · [Original studio](index.html)

Serve the repository root over HTTP. The two studio pages include their browser modules locally. To run the tests, install the Three.js peer using `npm install` and run `npm test`. The earlier [population experiment](population.html) is separate and uses simplified foliage.

## Living Trees

An interactive WebGL 2 simulation of trees in the wind. Change the wind, turn a branch into a load test or zoom in to watch two leaves move around each other.

![The same red maple in light and strong winds, followed by a view of bending stress in the wood](wind.webp)

Both trees have the same 6,088 spans and 42,438 leaves. The wind on the right is six times as fast. The second view hides the leaves while keeping their weight and drag in the calculation.

[Studio screenshot](preview.jpg) · [Simulation API](#use-the-simulation-without-a-browser) · [Model and limits](#equations-and-scope) · [Contact measurements](#contact-measurement) · [Tests and examples](#verification-and-examples)

## Launch

Follow the [local setup](#run-locally). The studio uses ES modules and an import map. All runtime assets are local.

Open [the interactive tree](http://127.0.0.1:8072/index.html), [a leaf pair in wire view](http://127.0.0.1:8072/index.html?demo=pair&mode=wire), [a backlit leaf](http://127.0.0.1:8072/index.html?demo=leaf), [a contact demonstration](http://127.0.0.1:8072/index.html?demo=contact) or [the birch under load](http://127.0.0.1:8072/index.html?species=birch&mode=stress&gust=1).

Drag to orbit, scroll to zoom and right-drag to pan. Press Space to pause and H to collapse or reopen the controls. The circular controls pause, orbit, frame the tree and sample a new seed. The four presets are red maple, English oak, silver birch and weeping willow. Their proportions, colours, wood properties and leaf areas are illustrative.

- **Natural** displays a procedural bark surface, tapered limbs, individual folded leaves, transmission and a soft studio ground shadow on a neutral backdrop.
- **Wire** draws the woody mesh and blade outlines with midribs and fine veins. **Black edge** in Natural mode deliberately adds a fine black contour. This option starts off.
- **Contacts** highlights participating blades. **Inspect leaf contacts** isolates two leaves on the same twig and reports angular corrections with the rest of the crown still participating in the solve. The counts describe disk proxies across the entire crown. Side view turns the camera 70° and Original pair selects the initial inspection fixture.
- **Stress** hides foliage while retaining its weight and drag. The colour scale saturates at 20 MPa. Values are interpolated between joints. The small graph shows recent root stress with an adaptive vertical scale.
- **Leaf detail** follows an exposed twig with a shallow depth of field. The specimen can sway during inspection. Choose Whole tree to return.
- **Check surfaces** copies the current pose, tests the full crown in a separate worker and reports intersections remaining in that snapshot. The display keeps moving. The timestamp identifies which pose was counted.
- **Swing mass** hangs a 2.5 kg test weight from a moving branch on a 0.78 m tether. A brief ring marks contact. Mechanics lets you change the mass or set it to zero to detach. The test remounts on a mature canopy.
- **Send gust** injects a travelling pulse with a peak increment of 14 m/s. Changing the bearing rotates the horizontal wind. A heading of 0° points along positive X and 90° along positive Z.
- **Growth** exposes successive spans of a seeded crown. Leaf area scales both the visual blades and the estimated wind and weight loads. The slider is a geometric growth fraction.

The live graph includes 2.3 simulated seconds of settling. Species changes preserve wind and environmental controls and load the new wood modulus.

## Use the simulation without a browser

The ES module in [lib/tree.js](lib/tree.js) only needs the bundled Three.js math classes. No DOM, canvas or external package is required. SI units apply except for the configurable wood modulus in GPa and angle in degrees.

```js
import { TreeSimulation } from './lib/tree.js'

const tree = new TreeSimulation({
  species: 'maple',
  seed: 19,
  wind: 6,
  turbulence: 0.3,
  damping: 0.26,
  payload: 2.5
})
tree.step()
tree.contacts.strike()
tree.gust(12)
for (let frame = 0; frame < 180; frame++) {
  tree.step()
  console.log(tree.time, tree.height, tree.baseStress / 1e6, tree.contacts.hits)
}
```

| Input | Library range | Interpretation |
|---|---|---|
| species | maple, oak, birch, willow | Constructor preset |
| seed | signed 32-bit integer | Constructor geometry seed |
| wind | 0–35 | Reference speed in m/s |
| heading | −360 to 360 | Horizontal direction in degrees |
| turbulence | 0–1 | Oscillatory variation |
| modulus | 0.5–35 | Young’s modulus in GPa |
| damping | 0.01–1.5 | Damping ratio |
| gravity | 0–25 | Downward acceleration in m/s² |
| age | 0.1–1 | Growth fraction |
| foliage | 0–2 | Leaf area multiplier |
| payload | 0–12 | Suspended mass in kg |

Use `configure({wind: 8})` to change live settings. Numeric values are clamped to the ranges above. Unknown keys and non-finite values throw. `step()` advances 1/60 s. `advance(seconds)` accumulates fixed steps with a 0.2 s catch-up limit. `gust(speed)` starts a new travelling pulse. `contacts.strike(speed)` gives the attached mass a velocity toward the trunk. `contacts.hits` counts solver steps in contact, so several steps may represent one impact.

Each segment exposes `parent`, `end`, `vector`, `frame`, `mass`, `force`, `moment` and `stress`. Rest coordinates and deformed positions are in metres with Y up. Estimated stress is in pascals. Loads are sampled before each pose update. Call `evaluate()` for a snapshot of loads at the current pose. The suspended weight contributes forces separately from the wood and foliage total in `mass`.

## Equations and scope

1. A seeded, recursive branching rule places lateral shoots around their parent axis. A minimum parent radius is propagated from the daughter radii using a power sum with exponent 2.28. A smooth growth window changes length and section thickness.
2. A span of length L and radii r₀ and r₁ has approximate wood mass ρπL(r₀² + r₀r₁ + r₁²)/3. The illustrative leaf mass density is 0.19 kg/m². Each blade contributes its preset area times growth and the adjustable foliage multiplier.
3. Drag magnitude uses ½ρₐCᴅA u² with ρₐ = 1.225 kg/m³ and Cᴅ = 0.8. A height profile, sinusoidal gusts and a travelling Gaussian pulse vary the speed. A speed-dependent reduction in exposed foliage area mimics reconfiguration. The local field is prescribed. Foliage does not solve a fluid volume or a wind wake.
4. Loads act at span midpoints. A pass from tips to root accumulates external force, lever-arm moments, subtree mass and scalar inertia via the parallel-axis rule. Perpendicular bending moment M acts on an angular spring with I = πr⁴/4, k = EI/L and c = 2ζ√(kJ). J is an approximation of subtree polar inertia.
5. The local equation Jθ″ + cθ′ + kθ = M is integrated with a backward Euler spring and explicit external torque. Parent rotations are propagated through every descendant. The model bounds each local angle at 0.22 rad. Estimated outer-fibre stress uses σ = 4|M|/(πr³).
6. Large woody axes through order two use a sweep along X and closest points on tapered segments. A compliant penalty responds to additional compression. Shared junctions and existing overlaps are treated as fused wood. Ground contact redirects a loaded shoot while preserving its length, rotates its attached leaves and feeds a bounded force up the branch. Near the surface each blade spreads from its petiole and curls under load.
7. The test weight is substepped at intervals no longer than 1/120 s. A projection loop enforces the tether and resolves sphere contact against moving tapered spans. An approximate tension and a capped contact reaction feed back into the wood solver. The ring marks genuine correction steps. The tether is a straight constraint with no independent collision mesh.
8. Each petiole starts on the tapered support. A rest-pose search minimizes blade crowding and stalk crossings while keeping its insertion point fixed. A parallel-transported local frame follows the twig. Short terminal spurs carry proportionally smaller blades, from 78% to 100% of the preset linear scale. The separate nominal area used for tree drag remains a species-level estimate.
9. The contact solver hashes oriented blade disks into a 3D grid and tests neighbouring cells. Disk radius is 40% of the smaller blade dimension. The solver tests opposing angular displacements for isolated contacts. In crowded clusters it evaluates up to seven candidate angles against the other local disks, including nearby disks that were initially clear. The lowest-cost response is rate limited. Rotations act about the distal end of the petiole. Blade contact does not add forces back into the wood solver.
10. A worker computes responses with at most one transform packet in flight. Pose and response buffers are recycled. The display thread updates weight, flutter and twist directly from the moving branch poses, then blends towards the latest angular correction. A synchronous fallback is available. Inspect leaf contacts additionally checks the selected pair’s folded triangles every displayed frame and tries small opposing angular displacements if the surfaces cross. It can apply a larger local correction than the whole-crown solver.

## Orientation API

[lib/orientation.js](lib/orientation.js) supplies the rest frames and short-term response. The visual arrangement follows the botanical categories documented for [red maple](https://plants.ces.ncsu.edu/plants/acer-rubrum/), [English oak](https://plants.ces.ncsu.edu/plants/quercus-robur/), [silver birch](https://plants.ces.ncsu.edu/plants/betula-pendula/) and [weeping willow](https://plants.ces.ncsu.edu/plants/salix-babylonica/). The exact insertion angles, stem lengths, drag and torsion coefficients are illustrative choices.

| Function | Behaviour |
|---|---|
| `insertionFrames(tree)` | Transports an orthonormal reference along each woody axis |
| `attachment(habit, frame, node, j, radial)` | Writes the radial direction into a vector and returns the insertion fraction. Maple buds are opposite at one node and successive pairs turn by 90°. The other presets have alternate insertions. |
| `shelterField(centers)` | Bins the rest crown in one-third-metre cells. Six upstream cells are sampled for each of four cardinal directions. |
| `windState(tree)` | Builds a reusable velocity, direction and gravity description for a simulation instant |
| `localWind(w, blade, field)` | Interpolates directional shielding, returning an exposure factor between 0.28 and 1 |
| `orientInWind(node, blade, w, field)` | Updates `blade.base`, `blade.twist` and `blade.exposure` from the branch orientation and local wind. Angles are radians. Twist is a shader displacement coefficient. |

Blade normals seek a mixture of skylight, a fixed directional light and the open side of the crown. The model adds downward sag, pressure normal to the blade, a travelling gust and a small individual ripple. It does not use the camera to orient the leaves. The shelter field is a static estimate and does not recompute an aerodynamic wake. To inspect a crosswind, open [the whole crown](http://127.0.0.1:8072/index.html?wind=14&heading=-65) or [a close view](http://127.0.0.1:8072/index.html?demo=leaf&wind=14&heading=-65). The studio background remains neutral in both.

## Contact measurement

```js
import { TreeSimulation } from './lib/tree.js'
import { placeLeaves } from './lib/leaf-layout.js'
import { snapshot, auditSnapshot } from './lib/snapshot.js'

const tree = new TreeSimulation()
const geometry = placeLeaves(tree)
for (let i = 0; i < 138; i++) tree.step()
geometry.userData.contact.update(tree)
const result = auditSnapshot(snapshot(tree, geometry))
console.log(result.metrics.hits, result.wood.contacts)
```

The audit rebuilds all leaf bounds from 12 folded triangles per blade, including the displayed hinge angle and wind twist. It intersects candidate triangles in 3D, then samples their shared line against both 1,024-pixel silhouette masks. Each intersecting pair is counted once. The audit includes new crossings created by correction. Very small grazing contacts, exactly coplanar surfaces, subpixel contours and continuous motion between samples are outside this check. Stalk–wood contacts use a tapered capsule approximation and exclude the fused first 15% of the host attachment.

The reference sweep uses 42,438 red maple leaves, seed 19 and a 14 m/s pulse after 138 settling steps. The two builds use identical wind and branch poses. Placement, blade size, light response and contact correction all changed, so the numbers measure the whole revision. The current sweep uses an eight-step worker cadence with 60 Hz presentation. Actual browser scheduling can differ.

| Simulated time | Wind | Previous post-solve crossings | Current post-solve crossings | New crossings included | Stalk–wood contacts, previous → current |
|---|---|---|---|---|---|
| 2.30 s | 6.60 m/s | 160,956 | 53,722 | 4,911 | 1,015 → 88 |
| 3.13 s | 20.65 m/s | 170,991 | 56,618 | 5,513 | 1,022 → 119 |
| 4.00 s | 7.86 m/s | 161,829 | 54,012 | 4,995 | 996 → 82 |

On the original inspection pair, the previous mesh crossed in 94 out of 103 sampled frames. The current whole-crown pass crossed in 6. With the additional close-up check, neither the original pair nor the second pair crossed in these 103 samples. The largest displayed blade-angle step fell from about 61° to 5.7° on this fixture. Dense regions still contain intersections. The reported pair results do not represent a guarantee across the tree.

For reproducibility, see [the previous measurements](tests/previous.json), [the current measurements](tests/current.json), and [the sweep](tests/surface-sweep.js). The finite disk broad phase also matches exhaustive pair enumeration on a separate synthetic 480-leaf patch.

This is an illustrative mechanics study. Species values and foliage coverage are uncalibrated. The model omits root-soil failure, fracture, torsional modes, contact friction and biological adaptation. Do not use it to evaluate safety or predict real tree failure. For context, Pirk and colleagues studied wind-driven development, particle-based air flow and stress in [Windy Trees](https://geometry.stanford.edu/lgl_2024/papers/pnhbd-wtcsrfdtm-14/pnhbd-wtcsrfdtm-14.pdf). The simpler solver here uses prescribed flow and local springs.

## Wind study · 24 seconds

With the local server running, open a frame of the [canopy](http://127.0.0.1:8072/index.html?film=1&study=1), the [matched wind comparison](http://127.0.0.1:8072/index.html?film=1&study=1&t=6), the [stress field](http://127.0.0.1:8072/index.html?film=1&study=1&t=9.5) or the [three species](http://127.0.0.1:8072/index.html?film=1&study=1&t=19.8). These URLs pause on the requested frame. The regular interactive page runs continuously.

After `window.ready === true`, `window.renderAt(seconds)` draws and returns the same 1920 × 1080 canvas on each call. To capture the study, request frames 0 through 719 at 30 fps and copy the canvas before advancing. For example, run this in the browser console on any of the study URLs to display the first comparison frame.

```js
const canvas = window.renderAt(140 / 30)
console.log(canvas.width, canvas.height)
```

| Frames | View |
|---|---|
| 0–69 | A gust moving through an established red maple |
| 70–109 | Backlit veins on a moving leaf |
| 110–139 | Two leaves on one twig after solving the hinge angles |
| 140–254 | Two instances of the same seed under light and strong winds |
| 255–319 | Bending stress in the two trees, with the foliage forces retained |
| 320–379 | Six seconds of wind speed and base stress on a shared time axis |
| 380–439, 440–499, 500–559 | Silver birch, English oak and weeping willow |
| 560–631 | All three species in the same gust, with the root mean square speed of terminal branch tips |
| 632–719 | Return to the red maple |

Both maples in the comparison share seed 19, geometry, camera, wind direction and turbulence. Their nominal wind speeds are 3 and 18 m/s. The displayed speeds include changes over time and gusts. All three other species share a wind clock, including their time off camera.

The branches step at 30 Hz. Wide views recompute leaf orientation and twist on every frame and interpolate contact corrections sampled every six frames. The isolated pair uses the folded meshes every frame. The two tinted leaves have no detected intersections in the 30 displayed samples. This check covers only the pair at those instants. Run `node --test tests/study-track.test.js` to check timing, contact and the matched wind conditions.

## Earlier film captures

### Growth and load test

Open `index.html?capture=1&film=1`. Once `window.ready` is true, `window.renderAt(seconds)` synchronously returns a 1920 × 1080 canvas. Sample frames 0–899 at 30 fps. Forward seeks replay the inputs from the previous frame. Backward seeks restart the seeded scene. Append `&t=15` to inspect the contact closeup. Each new call reuses the same output canvas.

The 30-second sequence shows wire growth, canopy expansion, an isolated pair of moving leaves with their rotation angles, the tethered load, bending stress under a gust and a full crown in the studio. The test-mass shot advances 1/72 simulation second per film frame for slow motion. The other shots advance 1/30. With the reference seed, two contacts occur at approximately 17.90 and 19.63 seconds on the film timeline.

### Leaf contact film

[Open the 30-second contact study](http://127.0.0.1:8072/index.html?film=1&contactsfilm=1). After `window.ready`, call `window.renderAt(frame / 30)` to obtain a 1920 × 1080 canvas. Frames 0 through 899 advance the study. The optional `t` parameter opens one frame at a specified time in seconds.

The first second begins in a mature crown after 30 warm-up steps. Each visible trail follows a sampled terminal branch tip over the preceding 0.5 seconds. Projection uses the current camera for the entire path. The speed readout averages instantaneous 3D speeds across all fourth-order branch tips.

At 1.2 seconds the view isolates leaves 37,905 and 37,900 from seed 19. Copper and gold distinguish their natural shapes. The cyan trace lies on both uncorrected, folded surfaces where their opaque blade masks overlap, excluding petioles. Its length is the sum of sampled intersection spans. The gold and cyan lines follow those same material coordinates after the two hinges move. Arrows identify two matching material points. Their 3D separation is local and does not give minimum clearance over the entire pair.

The hinge opening is slowed over 24 frames from 4.73 to 5.53 seconds. From 7.4 to 12.1 seconds the two panels compare free motion and correction at precisely the same mechanical time. A wire view, a leaf cluster, measured tip trails and the stress field lead back to the whole crown. All 414 isolated-pair steps have an initial blade crossing in the mesh test. The fully corrected pair has zero at those sample times. The isolated solve excludes neighbouring leaves, and the result does not extend to the whole crown or motion between time samples. Run `node --test tests/contact-track.test.js` to repeat this check.

## Verification and examples

Use a current version of Node.js with the built-in test runner. The tests and examples use the bundled modules.

```sh
npm test
node examples/gust.js
node examples/compare.js
node examples/orientation.js
node tests/surface-sweep.js --old
node tests/surface-sweep.js
```

[The gust example](examples/gust.js) prints a CSV time series. [The comparison example](examples/compare.js) runs all four presets. The tests cover unit scaling, determinism, unloaded equilibrium, torque and inertia balances, stiffness, damping, growth, numerical bounds, heading, contact geometry, attached loads, detachments and the impact response of all four species.

Three.js core, renderer and OrbitControls are included under [their MIT licence](lib/LICENSE).
