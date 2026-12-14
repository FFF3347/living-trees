# Living Forest

The primary view draws the original Living Trees model. Each leaf has its own attachment, petiole, folded blade, contact hinge, wind response and cast shadow. The shader deforms all instances from the same branch poses in the light and camera passes. Camera distance changes the contact calculation while the mesh and texture of every leaf stay intact. The host owns the scene, camera, renderer, lights, clock and animation loop.

Serve this folder over HTTP and open [the circling camera](forest.html), [the original camera path](forest.html?flight=classic) or [the unmodified studio layout](index.html). All browser resources are local. With reduced motion enabled, use F to start the camera.

| Action | Input |
| --- | --- |
| Switch species | Upper left menu in the crown and leaf flights |
| Compare skies in Drift, Glint or Sunlit | C or the Clouds and Clear sky button |
| Compare wind and framing on the same tree | Choose Breeze, then Storm or Sunlit |
| Move between the full crown and leaf study | Leaves or Crown on the camera bar |
| Inspect the lowest willow shoots | Ground on [the stage](forest.html?flight=leaves&species=willow&ground&lighting=gold) or [a tiled slope](forest.html?flight=leaves&species=willow&ground&slope&lighting=gold) |
| Hold shot time while wind continues | Space during flight |
| Send a gust through this tree | Click the canvas |
| Toggle quarter speed | S |
| Open or close lighting | I or the light in the upper right |
| Aim the sun or moon | Right-drag, Alt-drag or choose Place sun and drag |
| Compare lighting at a fixed camera pose | [Open the held shot](forest.html?flight=branches&lighting=dawn&t=27&hold&lightsPanel) |
| Return to the earlier stage | Choose Studio in the lighting panel |
| Study the stem and roots under side light | Bark or [relief flight](forest.html?flight=relief) |
| Follow a scaffold branch into the crown | [Branches](forest.html?flight=branches) |
| Hide and restore leaves without changing the load | B or Bare in the branch flight |
| Toggle a plain clay surface on the wood | M or Clay in either wood flight |
| Take control of the camera | Drag, pan or scroll |
| Inspect a moving leaf and return | L |
| Inspect a contact pair, wireframe or stress | Explore, then choose a mode |
| Change the growth year | Explore, then drag Growth |
| Leave the flight, restart it or hide controls | Esc, F or H |

[Drift](forest.html?flight=drift) opens by default. Four seven-second portraits share a fixed sun, moving clouds, pollen and the low-angle shafts from Glint. A closer pass magnifies the foliage at the aim point by 19–23% while leaving the wide framing unchanged. The camera approaches maple and birch, then pulls back from oak and willow. The local film `dist/Living-Forest-Drift-4K60.mp4` has four chapters and one continuous stereo track.

Choose **All trees** to play the sequence. On desktop, the player prepares all four trees at first load. Only the current tree is attached and simulated. On narrow screens it prepares one tree per cut to limit memory use, which can delay a cut. Selecting one species keeps its 36-second orbit and releases the other trees. Space holds the camera while the wind and sky advance. The camera slider can seek across all four portraits. Use [clear sky](forest.html?flight=drift&clouds=0) to start without clouds, or press C to toggle them.

[Glint](forest.html?flight=glint) retains the clear-sky maple portrait. The camera turns once in 36 seconds, using the same 32° lens and distance as Sunlit. It travels at 60% of the earlier pace from 3.75 to 10.25 seconds. The mechanical clock keeps running at full speed. The local 14-second film `dist/Living-Forest-Glint-4K60.mp4` follows the red maple from a full view into the backlit crown and out again. Try [the same view with clouds](forest.html?flight=glint&clouds) or [hold the camera at the closest pass](forest.html?flight=glint&t=7&hold). Press Space to continue the orbit. The species picker uses the same approach for all four trees.

[Sunlit](forest.html?flight=sunlit) keeps the earlier pacing. The camera makes a 33-second revolution on the selected tree. The film cuts between four trees at 5.5-second intervals. Maple and birch start wide, then move toward a spray of leaves. Oak and willow start among backlit branches, then pull away. The optical centre remains outside the foliage. The sun stays fixed. [Start with clouds](forest.html?flight=sunlit&clouds) or press C during the flight to change the sky in place. Both versions use the same Breeze wind and tree mechanics.

The earlier [Breeze flight](forest.html?flight=breeze) keeps the root collar in view. The camera circles the selected tree every 22 seconds, easing toward the trunk once in each quarter turn. Holding the camera leaves the breeze running. Resuming or completing a lap preserves wind time. The tree uses its original spring stiffness and the same individual leaf mechanics as Rustle. The film `dist/Living-Forest-Breeze-4K60.mp4` uses one quarter turn per species.

The optional [Gale flight](forest.html?flight=gale) keeps the whole tree in frame during two gusts from opposite sides. A shallow arc and a roughly ten percent move forward bring the branches closer. The camera holds after 4.5 seconds while the wind repeats. Press S to slow down. In Explore, Wind speed goes up to 35 m/s and Trunk flexibility changes the bend independently of leaf motion. The local film is `dist/Living-Forest-Gale-4K60.mp4`.

The [Quartet camera](forest.html?flight=orbit) gives each species 24 seconds. One shot moves around the tree and the other moves around a specific cluster of leaves. The mechanical simulation runs through the cut. The [storm camera](forest.html?flight=storm) slows down as two pressure fronts reach the tree and the branches spring back. The camera slider moves the lens only. Change species or reload to restart both clocks. The film combines all four portraits and the four storm passes. The interactive viewer keeps one tree in memory and lets you select the next one.

The earlier [Rustle shot](forest.html?flight=canopy) frames the whole crown. The camera turns 34 degrees over 30 seconds and keeps its target independent of the tree pose. The demo in `crosswind.js` uses `TreeSimulation.configure` at the fixed mechanical step to vary speed, turbulence and heading. Nine calls to `gust` send pressure fronts across the branches. Heading reversals happen during lulls. Holding the camera leaves the wind running. An explicit `wind` query parameter restores the manual background speed and studio gust schedule. The wide shot enables `leafBreeze: 1` for all four species. [Set it to zero](forest.html?flight=canopy&leafBreeze=0) for the earlier Crosswind motion. The studio and previous shots keep their original defaults.

The [leaf flight](forest.html?flight=leaves) follows a real instance for 30 seconds, starting on maple leaf 13,808 of seed 19. From 1.8 to 10 seconds it exposes the folded mesh, cutout, vein thickness and pigment. It moves closer to the margin, turns around the petiole and pulls back into the moving crown. In the first 20 seconds a held camera stays attached to the moving specimen. At the end press Space to replay. [Wind](forest.html?flight=wind) retains the earlier fork and 24-second loop adapted from the Cinq Mondes path. The classic option keeps the original camera timing and gust schedule.

The species picker rebuilds one crown at a time and preserves the lighting and camera time. The willow leaf study uses instance 19,060 on seed 19. Other seeds use the selected tree's own focus. Young trees with an undeveloped focus fall back to the exterior camera. The growth control maps 0–100 years onto the studio's normalized age range of 0.1–1.0. This is an illustrative growth scale. Releasing the slider rebuilds the selected year from the seed and replays 138 settling steps. The wind then continues unless paused.

### Inspect the leaf in a host scene

Pass a local instance index and a normalized progress value to `TreeView.display`. The effect reads the existing UVs and texture channels and never writes to the wind or contact state. The depth pass retains the cutout, including holes. The line drawing follows the actual twelve triangles, including the two halves of the blade and their diagonals.

```js
const index = view.focus?.index
view.update(false, { camera, focusLeaf: index })
if (index !== undefined) {
  view.display({ anatomy: { index, progress: 0.64 } })
}
renderer.render(scene, camera)
```

Use progress 0.29 for the folded mesh, 0.64 for the veins, or 0.82 for the pigment front. Pass `view.display()` to restore all normal materials. The existing wireframe and pair tools are independent.

### Full-resolution rendering

The flight, macro view and recording render directly into the WebGL drawing buffer. There is no depth blur, vignette or lower-resolution intermediate pass. The viewer follows the display density up to 8,294,400 pixels. Rendering on a smaller screen uses its own pixel count. The Crosswind film is captured at 3840 × 2160 and 60 fps. Folios uses the same resolution at 30 fps. Neither recording depends on window size.

### Clear sky lighting

`forestLight` is an optional Three.js group. The [demo](forest.html?flight=branches&lighting=dawn) uses it for the First Sun flight. The [standalone example](examples/minimal/main.js) applies it to the articulated tree and four tiles of user terrain. Hosts can also keep their existing lights by omitting the `lighting` option on `treeView`.

```js
import {forestLight, treeView} from 'living-forest';

renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const lighting = forestLight({lighting:'dawn', resolution:2048, span:9});
lighting.setTarget(new THREE.Vector3(0, 5, 0));
scene.add(lighting.group);
lighting.applyTo(soilMaterial); // MeshStandardMaterial, once before rendering
const view = treeView(tree, {lighting, stream:true, crown:true});
scene.add(view.group);
await view.ready;

// Render using the host's camera, clock and loop.
lighting.configure({lighting:'silver'});
lighting.configure({bearing:-35, elevation:12, haze:.7, exposure:.2});
view.update(false, {camera});
renderer.render(scene, camera);

// On teardown
view.dispose();
lighting.dispose();
```

The preset keys are `alpine`, `silver`, `dawn`, `gold`, `ember`, `storm` and `moon`. Their names, angles, linear RGB values and mist and halo strengths are in `lightingPresets`. `lighting.settings` is a read-only snapshot. Setting a preset restores its sun angles and keeps exposure, haze, scattering and shaft strength. Set an explicit angle in the same call to override it. `lighting.reset()` restores Golden hour and neutral adjustments. `lighting.enabled = false` hides the rig and returns bound surfaces to host shading. The app also reactivates its original studio lights.

| Setting | Range | Role |
| --- | --- | --- |
| `bearing` | −180 to 180° | Degrees from +Z towards +X |
| `elevation` | −35 to 89° | Degrees above the horizon. Direct light fades below it |
| `scattering` | 0.12 to 2 | Diffuse skylight, ground bounce and transmitted fill |
| `rays` | 0 to 3 | Shafts of light passing through gaps in the crown |
| `haze` | 0 to 2.5 | Aerial perspective and shaft density |
| `exposure` | −2.5 to 2.5 EV | Applied before the film curve |

The [clear sky implementation](forest/sky.js) adapts Lovis Odin's Cloud Lab preset table, solar direction, analytical horizon, halo, solar and lunar discs, attenuation and film curve. See the [source license](forest/CLOUD-LAB-LICENSE.txt). The clear sky contains no cloud field, vapour noise or cloud lighting cache. Direct transmission through thin tissue uses the actual solar direction, spectrum and shadow map. By default, 24 samples along a sight line read visibility from that same map. To keep the leaves sharp, the renderer does this in the surface and sky shaders without image-space light streaks, bloom, history buffers or a blur pass. The coefficient for aerial perspective is scaled to the size of this tree. Scattering approximates fill over surfaces and clear air.

Use a perspective camera, the standard sRGB display output, and a single shadow-casting directional light supplied by this group. `span` is the half-width of the orthographic shadow camera in metres. Set the target near the centre of the crown. Geometry outside this box cannot contribute to the shafts. Additional directional shadow maps, VSM and custom HDR output transforms are outside the tested setup. The sky fills the background. The group does not install a ground plane or move the camera. `applyTo` composes the existing standard material hook and owns no host texture. Dispose the rig after all views sharing it. Shader cost increases when looking towards the sun. The sparse visibility integral can show grain against bright backlight.

### Backlight and pollen

The [small example on a slope](examples/minimal/index.html?backlight) shows the optional lighting and wind controls. Enable directional shadows as above. These two lighting options are fixed when the rig is built.

```js
const sky = forestLight({
  lighting: 'gold', bearing: -68, elevation: 19.6, exposure: -.36,
  haze: .43, rays: 1.16, scattering: 1.05, backlight: true, pollen: 1250
});
tree.configure({leafBreeze: 1, windRipple: .82});
scene.add(sky.group);
const crown = treeView(tree, {lighting: sky, crown: true, stream: true});
scene.add(crown.group);
await crown.ready;

function draw(dt) {
  tree.advance(dt);
  sky.setTime(tree.time);
  crown.update(false, {camera});
  renderer.render(scene, camera);
}
// On teardown, call crown.dispose() followed by sky.dispose().
```

- `backlight` defaults to `false`. Enabling it takes 40 depth samples per eligible sight line and integrates the length of sunlit air in the shadow volume. Forward scattering is strongest close to the solar disc. Exposed thin tissue transmits extra light while the denser veins retain contrast. Set `rays` or `haze` to zero to disable the shafts.
- `pollen` is an integer from 0 to 65,536. The default of 0 allocates no point geometry. All seeds share one draw and drift around the light target. Only a few grains project into the backlit cone, pass the depth test and receive direct light. The drift is procedural and independent of the tree forces. Cloud and pollen time use the same `setTime(seconds)` call. Disposing the rig releases the point geometry and material.

### Clouds

The library defaults to clear sky. The Drift demo enables the cloud volume at startup. Call `cloudCells()` to fetch the local 96³ Cloud Lab noise volume over HTTP. Keep `forest/assets/cloud-cells.dat` relative to the module when bundling the library. The byte array can be shared. Each light owns its own WebGL 2 volume texture.

```js
import {cloudCells, forestLight} from 'living-forest';

const cells = await cloudCells();
const sun = forestLight({lighting: 'gold', bearing: -68, elevation: 19.6, clouds: cells});
scene.add(sun.group);
sun.setTime(4.25);  // pass elapsed seconds on every frame
sun.setClouds(null); // release the texture and restore the clear sky
sun.setClouds(cells); // reuse cached bytes without another request
sun.dispose(); // when the scene is finished
```

`sun.cloudy` reports whether the volume is enabled. A broken cloud layer samples 32 points along each sky ray. A thinner upper layer uses stretched noise. Both pass through the same atmospheric model and film curve as the clear sky. Wind moves the noise through world coordinates, so the camera can turn independently. The clouds affect the background only. They do not cast shadows on the tree or change leaf transmission. Rendering cost increases with the amount of sky on screen.

### Red maple materials

The renderer assigns 16 silhouettes deterministically to the 42,438 individual folded blades of maple 19. Each blade keeps its original attachment and hinge. The 4096 × 4096 RGBA atlas stores relief, pigment, vein thickness and coverage. It uses 64 MiB before mipmaps. The other species use four 1024² tiles in a 2048² atlas. Specimens repeat. Each instance has its own colour gradient and wind response.

The asymmetrical lobes, uneven teeth and paler undersides follow [NC State's red maple description](https://content.ces.ncsu.edu/identification-of-common-trees-of-north-carolina) and the [National Park Service's leaf study](https://www.nps.gov/articles/000/cny-treephenology-redmaple.htm). Primary veins run to the tips. Finer veins and pigment variation remain fixed in leaf space as the blade twists. Seven specimens have irregular perforations or missing edges, informed by the [University of Minnesota's examples of maple leaf damage](https://apps.extension.umn.edu/garden/diagnose/plant/deciduous/maple/leavesholes.html). The colour pass, shadow pass and detailed CPU audit all read the same contours. The fast contact solver still uses disks. A missing patch changes the detailed audit, while aerodynamic area, mass and fast contact radii stay those of the original simulation.

### Branch development

The [branch flight](forest.html?flight=branches) follows the lower limb of the same tree. The [seven matched views](evidence/branches.html) show the changes to the trunk, four orders of branching and bud scales. The [growth notes](GROWTH.md) explain the observations, implementation and limitations. A seeded sky estimate, the distribution of downstream leaves and the direction of the parent shape the wood at load time. The extra shoots and buds move with the existing mechanical spans. The camera, renderer and growth slider never change their random choices.

Use `view.display({bare: true})` to inspect the underlying tree without changing the wind load, leaf motion or shadow geometry of the wood. `view.display({bare: true, clay: true})` hides the leaves and disables the bark textures. `view.display()` restores the default appearance. A full tree uses 16 vertex attribute slots in the crown pass. A WebGL 2 context is required.

### Growth playback

[Growth](forest.html?flight=growth) animates one species from a leafy sapling to the original adult in 15 seconds. Drag the year to inspect a stage. Press Space to hold or resume growth. The wind clock runs independently. Add `&species=willow` or choose another species in the menu. The timeline begins with a planted sapling. Its years are illustrative and have no calibration to a measured growth series.

```js
import {TreeSimulation, treeView} from 'living-forest'

const tree = new TreeSimulation({species: 'birch', seed: 19, sapling: true, age: 0.1})
const view = treeView(tree, {stream: true, crown: true})
scene.add(view.group)
await view.ready
function draw(year, dt) {
  const fraction = Math.max(0, Math.min(1, year / 100))
  tree.configure({age: 0.1 + 0.9 * fraction})
  tree.advance(dt)
  view.update(false, {camera})
  renderer.render(scene, camera)
}
```

Set `sapling: true` on `TreeSimulation` or `plantTree` to start shortly after the first leaf-bearing spans form. The length and thickness of the supporting shoots increase on separate curves. Aerodynamic area and mass change with growth. At age 1, lengths, radii, springs and leaf counts match the original studio adult. Rewinding restores the same branch structure and leaf identities. Their instantaneous wind pose still depends on the mechanical clock. Omit the option for the original studio's age mapping. Call `view.dispose()` when done.

### Sculpted wood

Every full `treeView` uses 256 samples per ring on the shaft. Ring centres interpolate the original 16 trunk joints. The extra surface vertices carry the same interpolated pose into the shadow and colour passes. Local changes in radius and grain direction follow large branches and buttresses. A continuous mesh connects the root neck to the spreading ridges. On a planted tree each vertex samples the host surface at its own scaled horizontal position. The skirt sinks into the ground, including at tile edges.

Select `species` when creating the simulation. Maple keeps the original sculpted scan. Oak combines the scan with broken plates, birch adds pale horizontal strips over a rougher foot, and willow uses longer, deeper furrows. A periodic 768 × 768 field per non-maple view carries height, markings and two slope components. The CPU displaces geometry once. The shader reads the same coordinates as the branch bends and blends the parent's shading into the graft. A young shoot takes its own colour as its radius tapers. These are artistic profiles. The separately instanced population renderer keeps its lower geometry budget.

The [bundled CC0 material](forest/assets/README.md) comes from Rob Tuytel's [Bark Brown 02](https://polyhaven.com/a/bark_brown_02). It is an artistic bark reference, without species verification. Height and occlusion carve the vertices once at load time, then the renderer recomputes normals on the carved shaft. The depth exaggeration, colour and pore scale are art directed. Visible geometry and shadows share the carved surface. Branch mechanics and collisions continue to use the original mechanical radii. Individual flakes have no separate fracture simulation.

`treeView` remains synchronous. Await `view.ready` before the first capture or to measure a fully loaded scene. It rejects if an image is missing. The view can draw with a neutral wood surface while loading. Keep the four JPEGs alongside the ES modules when copying files manually. There are no runtime requests to Poly Haven. `view.display({clay:true})` disables the wood textures while retaining relief, lights and moving leaves. The optional `view.rootContact` texture stores flat-floor occlusion in its red channel over a four metre square centred on the stem, scaled by the first node's thickness. It is null on custom terrain and isolated branch views. The view disposes it along with the material maps.

## Wind and contact on a complete tree

`treeView(tree, {stream: true, crown: true})` is the configuration used by [the full flight](forest.html?flight=wind). Each of the 42,438 leaves gets its own angular velocity, curvature, torsion and damped return. The worker checks disk contacts across the tree. The animation thread integrates the three modes during the existing wind update. Both colour and shadow passes read the resulting leaf pose.

```js
const view = treeView(tree, {stream: true, crown: {budget: 72, friction: 0.42}});
scene.add(view.group);
function frame(seconds) {
  tree.advance(seconds);
  view.update(false, {camera});
  renderer.render(scene, camera);
}
```

- Pass a camera on each update for automatic selection. The solver searches near the viewing ray in tree-local coordinates, including a translated or rotated parent. It checks at most once every 0.18 seconds and keeps the neighbourhood while the new centre is within about 23 cm. At distances beyond about two metres the controller releases the detailed solve.
- `budget` limits the number of blades receiving the detailed surface calculation. The default is 72 and the minimum is two. Nearby blades can come from different branches. They keep their original wind phase, material, shelter values and attachment. The same cutout contact solver powers `branchStudy`. Its friction coefficient is adjustable. A change of neighbourhood eases out the previous response over 0.18 s and eases in the new one over 0.22 s. The background springs keep moving throughout.
- To study a particular blade, pass `view.update(false, {focusLeaf: 13808})` every step. Indices refer to the full crown. An explicit `null` requests the lightweight calculation everywhere. With neither argument the controller follows the built-in macro leaf if available. Advance at 60 Hz for a direct comparison with a branch study. The first view is primed on the macro leaf.
- Inspect `view.crown.stats` for the current focus, count, blend weight, contacts, sliding contacts and number of changes. `view.crown.hasContact(i, j)` reports a contact from the active surface solve even while its weight is changing. A response can leave two blades visibly touching with zero intersection.
- The rest of the tree uses disk contacts. Contacts across the edge of the detailed region remain approximate. The two methods use separate state, so a close-up cannot write its corrections back to the far field. The fine solver is discrete. An absence of intersections on two selected pairs does not guarantee it elsewhere.
- `stream: false` uses a fixed 0.1-second sampling interval for full-tree disk targets and updates the springs and close contacts at the simulation step. This mode is useful for offline capture. `stream: true` runs the broad search asynchronously with a synchronous fallback. Keep camera movements, inputs and simulation steps fixed for a reproducible offline recording.
- The original `treeView(tree)` behaviour remains available. The crown option and a branch study are mutually exclusive. The original studio and classic flight retain their original solvers.

## Blade contacts on a single branch

[Dance](branch.html?shot=dance) follows blades 14200 and 14205 as their edges meet, flex and release. Drag to take the camera. Press 1 for the branch, 2 or 3 for two views of blades 13805 and 13808, and 4 for Dance. S plays at quarter speed and the period key advances a single 60 Hz step. Space pauses, G sends a pulse and H hides the controls.

[Compare](branch.html?shot=side&compare) or C shows the disk model on the left and the folded blades on the right. Both run on the same instance of `TreeSimulation`. The two local movies show [different views of the experiment](evidence/README.md). `dist/Living-Forest-Release-4K.mp4` follows the Dance pair. `dist/Living-Forest-Dance-4K.mp4` compares the previous and current surface solvers.

`branchStudy` creates a synchronous experiment. It selects one connected branch and its descendants, retaining the parent tree's shelter samples, phase IDs, textures and petioles. All woody joints of the original tree continue to move. Only the selected branch participates in blade contact and rendering. The default full tree stays on the original disk solver.

```js
import {TreeSimulation, windSequence, branchStudy, treeView} from 'living-forest';

const tree = new TreeSimulation({species: 'maple', seed: 19, wind: 10, heading: -24});
for (let i = 0; i < 138; ++i) tree.step();
const breeze = windSequence(tree);
const study = branchStudy(tree, 572, {friction: 0.42});
const view = treeView(tree, {study});
scene.add(view.group);

function fixedStep() {
  breeze.advance(1 / 60);
  view.update();
}

function render(mode) {
  study.select(mode); // 'disk' or 'surface', neither advances the clock
  renderer.render(scene, camera);
}

function measure() {
  return [study.audit('disk').hits, study.audit('surface').hits];
}

function release() { view.dispose(); }
```

Advance the model and view once per 60 Hz substep. For slow motion, scale the elapsed time that feeds the accumulator. The solver predicts hinge angle, curvature and twist separately. When two opaque regions cross, the relative travel at the contact point sets the first trial correction. A bounded binary search refines the separation. Both blades respond according to leverage and compliance. The solver carries the contact normal across triangle seams.

Friction resists a small tangential slip and saturates smoothly. A friction correction that reintroduces a crossing is discarded. The solver revisits separated pairs in reverse order to handle neighbouring contacts without applying friction twice. After release, the three damped springs recover the free wind response. The stiffness, damping and default friction coefficient are artistic choices. Set `friction` to zero to disable it. Forces act on the blades only.

- `study.geometry.getAttribute('sourceId')` maps local instances to whole-tree leaf IDs. Branch 572 contains 513 blades. The pair view isolates two for drawing while all 513 interact.
- `study.hasContact(i, j)` reports whether the surface solver applied a response to the two local leaf indices during the latest update. Call it after `update()`. An active pair can have zero intersections after correction. Selecting the disk view leaves this result unchanged.
- `study.audit(mode, collect, ids)` rebuilds the deformed surface independently, returning intersections between blade pairs. Set `collect` to true for a Set of keys encoded as `max(i,j) * 1000000 + min(i,j)`. Optionally restrict the search to local indices `ids`. Audits omit petioles and have a separate runtime cost.
- `study.stats` gives CPU milliseconds for each model and the latest contact and sliding counts. `friction` in these diagnostics is accumulated estimated tangential displacement opposed in metres during the step.
- Use one view per study. The view owns the study once attached. If used without a renderer, release it with `study.dispose()`. The full-tree contact worker cannot be combined with the study.
- This prototype checks discrete poses. It can miss fast crossings and leaves some intersections in crowded clusters. It does not simulate tearing, permanent creases or contact with neighbouring branches outside the selected subtree. See [measurements](evidence/README.md).

## Leaf snapshots and cross sections

[Lamina](lamina.html) uses the same maple and weather as Drift. It stabilizes the camera relative to the twig shared by leaves 13805 and 13808. All 513 leaves of the branch participate in the solve. The mesh, cutout, veins and pigment appear in sequence for inspection. The simulation runs throughout, including the wireframe stage.

The following example creates an independent browser view. Supply a Three.js scene, camera and renderer. The plate draws its own diagnostic shading. It can also display saved samples after you dispose of the study.

```js
import {Vector3} from 'three';
import {TreeSimulation, branchStudy, leafPlate, refineLeaves} from 'living-forest';

const maple = new TreeSimulation({species: 'maple', seed: 19});
for (let i = 0; i < 138; i++) maple.step();
const branch = branchStudy(maple, 572);
const ids = [106, 109]; // Local to this branch and seed
const plate = leafPlate(branch, ids);
scene.add(plate.group);

function step() {
  maple.advance(1 / 60);
  branch.update();
  const pair = ids.map(i => branch.sampleLeaf(i));
  if (pair.some(x => !x)) return;
  const surfaces = refineLeaves(pair, 12);
  plate.display(surfaces, 1, renderer.getPixelRatio());
  plate.shade(renderer, new Vector3(0.18, -0.35, 0.92));
  const hit = branch.contactAt(...ids);
  if (hit) {
    // Slice parallel to the image plane, assuming an identity tree transform.
    const normal = camera.getWorldDirection(camera.position.clone());
    const lines = branch.section(surfaces[0], normal, normal.dot(hit.point));
    console.log(hit.point, hit.sliding, lines.length);
  }
  renderer.render(scene, camera);
}

function dispose() {
  plate.dispose();
  branch.dispose();
}
```

- `sampleLeaf(i)` returns a copy of the corrected surface or `null` for an inactive blade. Its 12 xyz vertices use the tree frame, in metres. Rows follow texture heights 0, 0.24, 0.62, 1 and columns follow 0, 0.5, 1. The hinge angle, free wind target, curvature coefficient and twist are the solver coordinates. The hinge angle and target are in radians.
- `contactAt(i, j)` returns `null` when the pair received no response on the latest tick. Otherwise `point` is a sub-texel intersection on the occupied surfaces before that response. `normal` is the unit response direction for the first argument. Reversing the indices reverses the normal. `sliding` records an accepted friction update. Both snapshot methods report the surface calculation even when the disk comparison is selected.
- `refineLeaves(samples, subdivisions = 12)` takes unrefined snapshots in a common coordinate frame. Each of the 12 triangles splits into `subdivisions²` smaller triangles. The accepted integer range is 1–24. At 12 subdivisions, a leaf has 925 vertices and 1,728 triangles before masking. A quadratic surface interpolates the solved control positions along and across the blade. Its displacement fades to zero near the other submitted surfaces. Pass interacting leaves together. The cost grows quadratically with their count and the refinement is intended for a few close leaves. The dynamics still use the original 12 control vertices.
- `plate.shade(renderer, directionToLight)` is optional. Call it after `display` and before drawing one or more cameras. A 1024² orthographic depth pass captures the current cutouts and holes. The plate owns this target and releases it in `dispose()`.
- `section(sample, normal, offset)` intersects the corrected triangles with the plane `dot(point, normal) = offset` in the sample frame. Both original and refined samples work. The result is a list of endpoint pairs. The 1024² collision mask excludes holes, gaps and the petiole. Sampling along the section advances by at most half a texel on each texture axis. At a detected contact, the corrected section can already show a small separation.
- `leafPlate(study, localIds)` requires a browser canvas for the original atlas and a live specimen for each distinct ID. `display(samples, progress, pixelScale)` accepts the same source IDs in the original order. A progress value of 0 shows the triangles, 1 shows the pigmented surface. The pixel scale controls the wire thickness. Without a plate, all three data methods also work in Node.

## Install locally in an empty project

The package is private and distributed as an npm tarball. The local build is in `dist/living-forest-1.18.0.tgz`. The wide shot is `dist/Living-Forest-Rustle-4K60.mp4`. The earlier `dist/Living-Forest-Crosswind-4K60.mp4` uses the same lens, light and branch motion. The leaf study is `dist/Living-Forest-Folios-4K.mp4`. The First Sun film is `dist/Living-Forest-First-Sun-4K.mp4`. The studio version is `dist/Living-Forest-Branches-UHD.mp4`. Earlier wood studies are `dist/Living-Forest-Bark-4K.mp4` and `dist/Living-Forest-Relief-4K.mp4`. From the repository root run the following commands. The example uses native ESM with an import map. A bundler can resolve the same bare imports through the package exports.

```sh
demo=$(mktemp -d)
npm pack --pack-destination "$demo"
cp examples/minimal/index.html examples/minimal/main.js "$demo/"
cd "$demo"
npm init -y
npm install ./living-forest-1.18.0.tgz three@0.171.0
python3 -m http.server 8073 --bind 127.0.0.1
```

Open http://127.0.0.1:8073/ to see one fully articulated maple on a four-tile slope. You can also run `npm install --install-links --prefix examples/minimal` from the repository and open [the example](examples/minimal/index.html) through your local server. For TypeScript install `@types/three@0.171.0` alongside TypeScript. Run `npm run check:package` in the original repository to create a new temporary consumer, install the packed artifact, type-check [the client](examples/minimal/check.ts) in strict mode and execute its Node smoke test.

## One tree in your scene

```js
import {TreeSimulation, treeView, windSequence} from 'living-forest';

const tree = new TreeSimulation({species: 'maple', seed: 19, wind: 10, heading: -24, leafBreeze: 1});
const weather = windSequence(tree);
const view = treeView(tree, {stream: true, crown: true});
await view.ready;
scene.add(view.group);

function frame(deltaSeconds) {
  weather.advance(deltaSeconds);
  view.update(false, {camera});
  renderer.render(scene, camera);
}

function onClick() { tree.gust(10); }
function release() { view.dispose(); }
```

Supply a Three.js WebGL 2 renderer, camera and lights. Use metres, seconds and a Y-up scene. The simulation integrates at 60 Hz. `tree.configure({wind: 6, heading: 30, age: 0.8})` updates the same individual. The four species are `maple`, `oak`, `willow` and `birch`. For several full trees create one model and view per individual, advance each once per frame and call the renderer once. Budget for every leaf on every tree.

- `trunkFlex` multiplies trunk compliance. Set it on construction or call `tree.configure({trunkFlex: 3})`. Values from 0.25 to 20 are supported, with 1 preserving the original stiffness. The first joint stays at its original stiffness. The multiplier increases from 1 to the selected value over the lower quarter of the rest height. Branch stiffness, mass, segment lengths and leaf meshes are unchanged. High values exaggerate bending for animation. The solver limits joint rotation and does not simulate breakage.
- `windRipple` runs from 0 to 1 and defaults to 0. A pair of travelling waves varies drag on branches and the wind targets on petioles before the contact solve. In Glint, `.82` modulates local branch airspeed by up to 8.61% of the configured wind. Reference speed, gust schedule and wood stiffness are unchanged. Petiole flutter uses `leafBreeze`. With zero wind and no gust there is no additional forcing.
- `leafBreeze` controls the additional motion of individual leaves. The range is 0 to 2, the library default is 0, and 1 matches Rustle. Use `tree.configure({leafBreeze: 0.6})` during playback. Zero background wind with no gusts gives no forced flutter. Existing spring motion settles over time. This setting leaves the wood, gusts, growth and blade geometry unchanged.
- Use `crown: true` for a damped hinge, curvature and twist response at every distance. Neighbouring blades sample the same travelling eddies at their supporting span. Exposure, orientation, length and the original blade index vary the response. The close contact solver, extracted branches and the contact worker share the same field. It is a deterministic approximation with no fluid grid or aerodynamic feedback from individual leaves to wood. For repeatable capture, omit `stream` and update the view on every fixed tick.
- `windSequence(tree, offsetSeconds = 0)` drives the demo weather. Call `weather.advance(deltaSeconds)` once per frame. It integrates the tree and supplies the wind, direction and turbulence before each 60 Hz step. The 30-second pattern launches 11 pulses. `weather.time` tracks the integrated seconds. An offset selects the weather phase without resetting the tree's physical state. `weatherAt(t)` and `windPulses` expose the background field and [time, added speed] pairs for synchronizing other effects. For manual weather call `tree.advance(dt)` yourself. A second optional callback receives the tree before each fixed step. The integrator caps a single advance at 0.2 seconds.
- `stream: true` uses the same module worker as the studio. It solves neighbourhood contacts while wind and hinge interpolation update at display rate. The fallback is synchronous. Omit the flag for a synchronous solver. A live worker may return on different display frames across runs.
- `view.display({wire, outline, contacts, macro, isolate, bare, clay})` changes inspection settings. Supply `isolate: {a, b}` with blade indices. `view.update(true)` draws the stress field. `view.contact.blades` and `view.leafGeometry` expose the individual joints and instances. `view.focus` references the actual moving segment used by the close camera.
- `snapshot(tree, view.leafGeometry)` captures the displayed pose and angle buffers. Send the result to `createAuditWorker()` for a separate surface audit. Terminate any audit worker you create. Dense leaves can still intersect.
- `placeCamera(camera, seconds, tree)` follows the original 24-second path. `flightPose(seconds, aspect, tree)` returns the eye, target, field of view, roll and focus distance. The retiming, close passes and neutral studio lighting belong to the demo.
- For recording at 30 fps the supplied [capture driver](tools/render-tree.js) advances two simulation steps per frame. With the `crown` parameter both steps include the detailed response. The original `bladeTrack` six-frame cadence is still available for reproducing the reference shot. Only use `view.update(false, {solve:false})` when you supply the hinge, twist and any curvature arrays yourself.
- `view.dispose()` detaches the tree, terminates its contact worker and disposes its geometries, textures and materials. Remove your listeners, stop your loop and dispose your own renderer and terrain separately.

### Plant at a world position

```js
import {Terrain, terrainGeometry, plantTree, treeView} from 'living-forest';
import {Mesh} from 'three';

const surface = new Terrain({
  bounds: [-24,-24,24,24], columns: 128, tileSize: 64,
  height: (x,z) => 2 + 0.22*x - 0.06*z + 0.32*Math.sin(0.37*z)
});
for (const tile of surface.tiles) scene.add(new Mesh(terrainGeometry(tile), soil));
const tree = plantTree({surface, x: 3, z: 0, seed: 19, rocks: [{x: 7, z: 0, radius: 1}]});
const view = treeView(tree, {stream: true, crown: true});
await view.ready;
scene.add(view.group);
```

`plantTree` returns a TreeSimulation. Its origin comes from the same triangles rendered by the host. The view applies that translation once. The root mesh samples 42 directions and follows the surface as the trunk grows. Keep the terrain static, single valued and continuous across the root zone. The collision model uses local coordinates. For hanging shoots, pose projection preserves span length and the child frame. The solver checks the tapered shaft in quarter steps near the terrain, damps sliding under load and returns a bounded reaction to the parent. Each compressed blade can slide radially from the fixed petiole and curl at the margin. The contact mesh, independent audit, colour and shadow passes use the same envelope. A snapshot of a gridded planting carries local triangle heights to the audit worker. Sampling is discrete. Fast motion, sharp ridges between samples or deep folds can still cause intersections. The GPU blade response needs a Terrain grid. A custom `heightAt` surface still drives roots and CPU contacts. Rock exclusions are conservative circles supplied by the caller.

The optional population renderer below uses simplified leaf clusters. The featured maple, film, studio and minimal example all use the full tree renderer.

## Separate population experiment

Serve the repository root over HTTP and open [population.html](population.html). All runtime assets are local, including the pinned Three.js r171 browser modules.

```sh
python3 -m http.server 8072 --bind 127.0.0.1
```

The camera starts a continuous 30-second flight. A click selects a stem or a point on the ground and sends a wave from it. Drag to orbit, right-drag to pan and scroll to zoom. The keyboard also works with an AZERTY layout.

| Input | Action |
| --- | --- |
| W A S D or Z Q S D | Move relative to the camera |
| E / C, Shift | Rise / descend, move faster |
| 1 / 2 / 3 | Inspect the oak on the bank, maple in a hollow and birch on a tile seam |
| Escape | Take over the camera in place |
| Year slider | Seek from year 0 to 100 |
| Space | Freeze or resume the wind and the flight |
| H, double tap | Toggle the controls, restore them |
| R | Restart the flight and reset the timeline |

For direct ground views use [the bank](population.html?ground=1), [the hollow](population.html?ground=2) or [the seam](population.html?ground=3). The default stand has 10,000 trees at year 100. Append `?count=100` or `?count=1000` for smaller stands on the same route.

### Population example

```js
import * as THREE from 'three';
import { Forest, ForestView, Terrain, terrainGeometry } from 'living-forest';

const surface = new Terrain({
  bounds: [-60, -60, 60, 60],
  columns: 240, tileSize: 60,
  height: (x, z) => 3 * Math.sin(x * .12) + Math.cos(z * .4)
});
const soil = new THREE.MeshLambertMaterial({ color: 0x7a8041 });
const land = surface.tiles.map(tile => new THREE.Mesh(terrainGeometry(tile), soil));
scene.add(...land);

const forest = new Forest({
  surface, seed: 137, count: 450, density: .9, spacing: 3.4,
  species: ['oak', 'maple', 'birch', 'willow'],
  rocks: [{x: 6, z: 5, radius: 1.2}],
  habitat(x, z, y) {
    if (z < -50) return null;
    return {moisture: Math.exp(-Math.abs(z) / 10), light: .74, density: y > 0 ? 1 : .55};
  }
});
const view = new ForestView(forest, { sun: [.4, .32, -.86] });
scene.add(view.group);
forest.setYear(80).setWind(5, 30).gust(9, -3, {at: 2, speed: 17, range: 75});

function frame(seconds) {
  view.update(camera, seconds);
  renderer.render(scene, camera);
}

function release() {
  view.dispose();
  forest.dispose();
  for (const tile of land) {
    tile.removeFromParent();
    tile.geometry.dispose();
  }
  soil.dispose();
}
```

Host lights shade the example ground. The canopy uses its own analytic daylight shader with sRGB output, sun direction, mist and haze. Keep the group at the world origin. Use metres, Y up, XZ horizontal and seconds on a single absolute clock. Render after updating the camera and calling `view.update`. Several cameras can share a stand by updating before each pass. Each view maintains its own culling buffers.

### Stand simulation API

Use `import { Forest, Terrain, TreeSimulation } from 'living-forest/simulation'` for headless work. The same exports are available from the main entry. `living-forest/tree` exposes the original model independently. The declarations in [forest/index.d.ts](forest/index.d.ts), [forest/simulation.d.ts](forest/simulation.d.ts) and [forest/tree.d.ts](forest/tree.d.ts) describe the full public types.

- `Terrain({bounds, columns, rows, tileSize, height})` evaluates a regular grid once. Bounds are `[minX, minZ, maxX, maxZ]`. Rows default to columns. Tile size defaults to 64 cells. `terrainGeometry(tile)` uses the same position and index buffers as `heightAt(x,z)`. Elevation is piecewise linear across the two rendered triangles per cell. Queries outside the grid return null.
- Existing terrain may provide its own `{bounds, heightAt(x,z)}`. Return height on the triangles actually drawn. Keep the surface static, continuous and single valued across every root footprint. Use `habitat` to exclude holes, cliffs and water with a margin. Recreate a stand after changing the ground. The optional GPU clamp for foliage uses the built-in Terrain grid.
- `new Forest(options)` accepts a numeric seed, a maximum count, a species list, a spacing in metres, a starting year and wind. A numeric density in [0, 1] scales the random population target. A density function instead weights acceptance across the site. A finite placement budget may leave fewer stems in a crowded stand. Check `forest.trees.length`.
- `habitat(x,z,y)` returns null to exclude a site, or an object with light, moisture, density in [0, 1] and optional relative species weights. The default mix favours willow in wet zones and birch in full light. Neighbour distances reduce lateral growth. Upwind neighbours also reduce wind exposure.
- `plants` reserves sites in array order ahead of random placement. Specify XZ, an optional species, rotation in radians, size multiplier and birth year. Negative years allow pre-existing trees. `rocks` describes conservative XZ circles. A candidate reserves up to seven mature stem radii, including root forks. Invalid reserved sites throw. Random sites are skipped. Keep boulders inside their supplied exclusion circles.
- `setYear(year)` clamps to [0, 100]. Stable IDs and age equations make scrubbing reversible, including birth, crown size and competition. `seek(seconds)` sets wind time independently. For identical motion compare the same year, time, wind and gust schedule.
- `setWind(metresPerSecond, headingDegrees)` uses +X for zero degrees and +Z for 90 degrees. `gust(x,z,{at,speed,strength,range})` schedules a travelling pulse. Defaults are current time, 20 m/s, unit amplitude and 90 m. `clearGusts()` clears the schedule. Events are retained for seeking, so clear old timelines in long sessions.
- `motion(tree, detail)` returns horizontal tip displacement, pulse and limb flexion. The stem uses an underdamped response at every distance. Close trees add two coupled modes integrated over a bounded history. `detail=0` skips this solve. The contact-rich solver in the studio remains available separately as `TreeSimulation`. Its optional `surface` uses tree-local coordinates with the collar at the origin.
- `nearest(x,z,maxDistance)` finds an active stem. `view.pick(ray, maxDistance)` returns a tree, point and distance, or null. Pass a normalized Three.js ray and the distance to the terrain hit to avoid selecting through a hill. Close roots use triangle intersections. Stems and crowns use geometric proxies, so picking through leaf gaps is approximate.

### Stand rendering and lifetime

`ForestView(forest, options)` creates a group for the host to attach. Set `sun`, `mist`, `haze`, optional `understory: {bounds, count, density}` and an optional `specimenId` for a close observation branch. `landmarks()` gives that branch, leaf, tip and foot in world space. The valley uses these positions for its flight.

The view rejects 24 m cells, tests conservative tree bounds and compacts seven instanced batches in front-to-back cell order. The outer crown centres persist across levels. A complementary screen-door transition reduces the stem from 180 to 32 triangles over 74–101 m. The inner sprays shrink between 62 and 152 m. Branch radii decrease progressively and the innermost sprays shrink from 15 to 44 m. The rooted collar is generated in tree-local coordinates from 42 perimeter directions. Each of seven buttresses divides into a smaller fork. Ribbon edges enter the soil and their upper arches follow local relief. Distant collars fade with a screen-door mask between 25 and 35 m. The lower stem extends below grade at every level.

To shade custom ground, sample the red channel of `view.shadowMap` with XZ normalised to forest bounds. Sample `view.contactMap` inside `view.contactBounds` with the same XZ convention and fade at the outer edge. The latter texture recentres in whole texels. See [the valley material](valley/landscape.js). These are approximate occlusion fields. Leaves use alpha-tested sprays, with a separate curved and veined mesh for the close branch. Water uses procedural sky reflections. Wind, succession and competition are illustrative models.

`view.stats` exposes visible tree bounds, cells and nearby physical trees for the last update. The count includes occluded bounds inside the frustum. `view.dispose()` detaches the group and frees its GPU resources. `forest.dispose()` clears the CPU population, spatial index and gust schedule. Both methods tolerate repeated calls. The host remains responsible for its render loop, renderer and terrain meshes.

See [measurements and limitations](evidence/README.md) for the local run and capture commands.
