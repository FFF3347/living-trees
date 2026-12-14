# Living Forest | Local verification

## Growth

[Live demo](https://living-forest.vercel.app/) · [Growth and rewind in WebGL 2](growth-playback.json) · [Tests](growth-tests.txt) · [Package check](growth-package.json) · [Film check](growth-film.json)

The live site opens on a single growing tree. The studio and the four-tree sequence remain available separately. The 15-second maple film uses the same 104° camera arc as the live growth study. It advances the simulation at 60 Hz from the sapling to the same fully grown maple. Music is optional. Supply the path to a local track after the query to use its last 15 seconds.

```sh
node tools/run.mjs "$base" verify growth-playback 'tree&flight=growth&species=maple'
node tools/run.mjs "$base" film Living-Forest-Growth-4K60 'tree&flight=growth&species=maple&crown' /path/to/music.m4a
node tools/site.mjs
```

The static application is written to `dist/site/living-forest` for hosting. Serve it over HTTP. No account, service key or backend is needed to play.

## Grove

[Film](grove-film.json) · [Interactive playback](grove-sequence.json) · [Test run](grove-tests.txt) · [Installation in an empty project](grove-package.json) · [Standalone client](grove-consumer.json) · [Original studio](grove-studio.json)

The WebGL 2 check counts every branch, checks the seam at the base of each trunk after displacement, and tracks the release of 19 wood textures across all four trees. The camera tests cover each of the four full orbits and eight studio tracks. Clearance is sampled against the resting branch curves. Wind can still carry moving leaves into the lens in the studio.

The five new takes share the 34-second timeline below. The oak camera centres its fork. The birch keeps the sun in the gaps between the sprays. The willow starts among hanging leaves and opens up to the trunk during the pullback. The film uses the original leaf counts and wind clock, with the same 360-frame English cutaway. The soundtrack is instrumental music generated with Suno v6. The music and rendered videos stay outside the repository.

For a new render, build the [macOS capture host](#reproduce-locally), start a local HTTP server and point `base` to its root URL ending in a slash. Provide a local instrumental track at least 34 seconds long. The script feeds WebKit frames directly to FFmpeg and fades the music over the last 2.45 seconds. The audit checks chapter boundaries, frame times, luma and distinct decoded pictures. The previous packet comparison belongs to the earlier Drift Study master.

```sh
node tools/run.mjs "$base" verify grove-sequence 'tree&flight=drift&driftAudit'
node tools/grove.mjs --grove "$base" /path/to/music.m4a
node tools/quartet-audit.mjs --grove
node --test --test-concurrency=4 tests/*.test.js
node tools/check-package.mjs --local-example
```

## Drift Study

[Full film audit](drift-study-film.json) · [Technical shot](../lamina.html) · [Tests](drift-study-tests.txt) · [Package in an empty project](drift-study-package.json)

The 34-second master `dist/Living-Forest-Drift-Study-4K60.mp4` uses five chapters. A packet-by-packet SHA-256 comparison with the original Drift verified all 1,680 tree frames. The 360 English inspection frames were rendered separately and inserted after the maple. The technical chapter replays six seconds of the same maple weather in a stabilized twig frame. The score follows this edit with a continuous synthesized wind and rustle track. The decoded master contains 2,040 distinct pictures at 3840 × 2160, 60 Hz, BT.709, with 48 kHz stereo.

| Start | Shot | Frames |
| --- | --- | ---: |
| 0 s | Red maple | 420 |
| 7 s | Leaf mechanics | 360 |
| 13 s | English oak | 420 |
| 20 s | Silver birch | 420 |
| 27 s | Weeping willow | 420 |

To reproduce, keep the 4 original Drift camera takes, wind cues and the Drift master from [the capture procedure](#drift). Serve the repository on loopback and set `base` to the URL ending in a slash. The existing files are protected from overwrite by the capture and film tools.

```sh
node tools/lamina-score.mjs
node tools/run.mjs "$base" verify lamina-interactive 'lamina&width=3840'
node tools/run.mjs "$base" film Mechanics-maple lamina
node tools/quartet-sound.mjs --study
node tools/quartet-film.mjs --study
node tools/quartet-audit.mjs --study
node --test --test-concurrency=4 tests/*.test.js
node tools/check-package.mjs --offline --local-example
```

## Lamina

[Interactive view](../lamina.html) · [Motion](lamina-motion.json) · [Playback](lamina-interactive.json) · [Earlier French film](lamina-film.json)

A six-second shot in the coordinate frame of maple twig 1987, seed 19. The Drift wind drives the whole tree. A branch study of 513 blades supplies both cameras and the section. The two visible specimens retain their original IDs, cutouts, pigmentation maps and fold coordinates. The mesh reveal is a rendering breakdown. It does not represent botanical growth.

The two display meshes each interpolate 12 control vertices with 1,728 triangles. The wire pass is clipped to the actual outline from frame zero. A depth map lets the leaves cast shadows on each other. Both the section and the camber readout use the refined surface. Camber is the perpendicular distance from the centre sample to a chord along the blade centreline, measured from the blade base to five sixths of the distance to the tip. Across all 360 poses the orange leaf measures 0.53–3.12 mm and the yellow leaf 0.85–4.37 mm.

Interpolation preserves the coarse diagonal in each cell. The displacement at a refined vertex is bounded by one third of the distance to the neighbouring control surface after subtracting the longest possible edge of a refined triangle. Cells intersecting the other surface therefore keep their original positions. Contact is still solved on the coarse triangles with both coverage masks. The curving is a visual refinement of those poses.

The solver responded on 201 of 360 fixed steps. The longest uninterrupted interval covers frames 171 through 220 inclusive, using zero-based frame numbers. An independent rebuild of the corrected pair found zero remaining blade crossings at the sampled times. This check covers only the selected pair at 60 Hz. Events between steps and contacts elsewhere on the branch are outside that count.

A turquoise ring marks the sampled intersection just before the solver separated the blades. The arrows depict opposite response directions with fixed lengths. The section follows a plane through that point, orthogonal to the side camera. Between events only the plane offset interpolates. The lines are freshly cut from the corrected meshes at every tick, enlarged 2.6 times relative to the side view. The lower graph shows hinge angles in degrees. The turquoise strip records contact. The wind readout is the tree's reference speed. The rustle is synthesized from wind and sliding.

The viewer computes the six seconds on load and replays the saved poses. WebKit verified pixel-identical seeking, single stepping, control visibility, the quarter-speed loop and disposal of two geometries and three textures. The offscreen playback check feeds elapsed time to the same animation function used by the display clock. The separate movie capture encodes every tick offline at 3840 × 2160. A full decode checks the video timestamps, audio duration and picture changes.

For an optional standalone clip, use a fresh output location. The original French release uses the same Lamina filename. The current viewer and the new master use English.

```sh
node tools/lamina-score.mjs
node tools/quartet-sound.mjs --lamina
node tools/run.mjs "$base" verify lamina-interactive 'lamina&width=3840'
node tools/run.mjs "$base" film Lamina-maple lamina
node tools/quartet-film.mjs --lamina
node tools/quartet-audit.mjs --lamina
node --test --test-concurrency=4 tests/*.test.js
node tools/check-package.mjs --offline --local-example
```

## Drift

[Watch all four trees](../forest.html?flight=drift) · [Clear sky](../forest.html?flight=drift&clouds=0) · [Camera replay](drift-paths.json) · [Decoded film](drift-film.json) · [Sequence](drift-sequence.json) · [Controls](drift-interactive.json) · [Frame times](drift-1080.json) · [Tests](drift-tests.txt) · [Package](drift-package.json)

Drift uses the Glint wind, leaf geometry, contact response and golden-hour lighting. It adds the moving Cloud Lab volume and brings the eye forward along the optical axis. The 32° field of view and wide compositions stay fixed. A small lateral adjustment places the birch spray in front of the sun. A vertical adjustment favours the oak leaves above the fork. Light integration tapers at the edge of the shadow map to remove a visible seam alongside the sun.

| Chapter | Leaves | Nearest aim point | Nearest leaf-bearing span tip | Magnification at closest aim vs Glint |
| --- | ---: | ---: | ---: | ---: |
| 0–7 s · Red maple | 42,438 | 7.07 m | 3.47 m | +19.0% |
| 7–14 s · English oak | 45,973 | 7.46 m | 3.97 m | +23.5% |
| 14–21 s · Silver birch | 45,973 | 6.49 m | 4.34 m | +22.0% |
| 21–28 s · Weeping willow | 87,378 | 7.03 m | 3.17 m | +20.5% |

The four chapters use 420 frames each. Camera distances are measured at seed 19. Blade edges may be closer and leaves can hide other leaves. The wind and cloud clocks advance across cuts. A single stereo track follows wind direction, speed and distance. The complete 3840 × 2160 BT.709 movie decoded to 1,680 distinct pictures in a 256 × 144 luma check, with 60 Hz timestamps, four chapter markers and 48 kHz stereo.

The WebKit check exercised each cut including the return to maple. It verified that only the active tree remained attached, that hold left the wind running and that the sky clock continued across species changes. A switch to a single oak released all four previous sets of leaf buffers. The single-tree check covered five viewpoints per species, two sky switches, live shafts and pollen, the ground inspection and a return to the main view. Both checks ran in a 3840 × 2160 drawing buffer and ended without WebGL errors.

The [live run](drift-1080.json) used Apple M5 Pro, WebKit, WebGL 2, 1920 × 1080 and one visible tree at a time. After 30 warm-up frames the four chapters took 37.483 seconds for 1,680 measured steps, or 44.8 frames per second on average. Median time was 22 ms and p95 was 29 ms. The live renderer met the 16.67 ms budget on 179 frames. These measurements include the GPU wait with one frame of overlap and exclude the initial load, video encoding and display refresh. The film uses offline capture to deliver the full 60 fps.

| Chapter | Measured frames | Median (ms) | p95 (ms) |
| --- | ---: | ---: | ---: |
| maple | 420 | 25 | 31 |
| oak | 420 | 21 | 27 |
| birch | 420 | 22 | 27 |
| willow | 420 | 22 | 29 |

To reproduce the checks, serve the repository on a loopback URL ending in a slash and set `base` to that URL. Build the WebKit runner described below and choose fresh filenames if you want to keep old captures.

```sh
node --test --test-concurrency=4 tests/*.test.js
node tools/check-package.mjs --offline --local-example
node tools/run.mjs "$base" verify drift-sequence 'tree&flight=drift&driftAudit'
node tools/run.mjs "$base" verify drift-interactive 'tree&flight=drift&species=maple&orbitAudit'
node tools/run.mjs "$base" bench drift-1080 'tree&flight=drift&width=1920&frames=1680&queued'
node tools/quartet-score.mjs --drift
node tools/quartet-sound.mjs --drift
for tree in maple oak birch willow
do
  node tools/run.mjs "$base" film "Drift-$tree" "tree&flight=drift&species=$tree&crown"
done
node tools/quartet-film.mjs --drift
node tools/quartet-audit.mjs --drift
```

## Glint

[Orbit](../forest.html?flight=glint) · [Hold on the leaves](../forest.html?flight=glint&t=7&hold) · [Clouds](../forest.html?flight=glint&clouds) · [Motion](glint-motion.json) · [Flight](glint-paths.json) · [Film](glint-film.json) · [Sun](glint-sun.json) · [Tests](glint-tests.txt) · [Package](glint-package.json)

Glint follows a single maple, seed 19, with 42,438 folded leaf meshes. The camera sweeps 72.2° with a fixed 32° field of view. It never comes closer than 4.75 m to the end of a leaf-bearing segment. The 14-second cut uses the opening of the 36-second interactive orbit. The light is fixed in world space. Its direction projects inside the frame for 726 of 840 frames. The [disc check](glint-sun.json) samples a four-pixel radius at that position in a 960 × 540 grayscale decode. The fraction above the luma threshold is an indicator of the gaps in the crown. Bright leaves and partial coverage can influence it.

### Wind and camera

Each row starts at the same position and orientation in both shots. The values are median travel in 4K pixels over the next 250 ms. To measure camera motion we freeze every leaf tip at its first pose. For leaf motion we project both poses from the final camera. The measurement uses the folded mesh tip before cutouts or occlusion. Both endpoints must stay within the central 95% of the screen on each axis. The sample contains 31,510 to 33,065 tips per row and version.

| Sunlit time | Glint time | Sunlit camera | Glint camera | Sunlit leaves | Glint leaves |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 4.00 s | 4.50 s | 42.70 | 26.96 | 7.21 | 9.46 |
| 4.50 s | 5.33 s | 23.86 | 15.38 | 9.33 | 6.80 |
| 5.00 s | 6.17 s | 12.87 | 7.99 | 7.94 | 8.20 |
| 5.50 s | 7.00 s | 15.43 | 8.89 | 6.07 | 11.45 |

Camera travel drops at all four poses. The film advances mechanics at 60 Hz through the slow part of the orbit, so the two shots reach each pose at different phases of the wind. These numbers do not isolate the effect of the new local waves. Both shots use Breeze's reference wind, normal wood stiffness and no automatic pulses.

### WebGL checks

The [clear](glint-interactive.json) and [cloudy](glint-clouds-interactive.json) runs each sampled five poses on every species in WebKit on Apple M5 Pro. Both used a 3840 × 2160 drawing buffer. Both restored the original sky pixels exactly on the second toggle. The camera held its position as the wind advanced, the willow returned from the ground inspection and the WebGL error code stayed at zero.

At the held 7-second maple camera position, hiding pollen changed 730 colour bytes by more than two levels. A second check hid the wood and leaves from the camera while retaining them in the shadow pass. With pollen off and the cloud clock held, two repeated draws agreed. Twelve mechanical steps later the clear-sky test found 7,640,193 changed colour bytes. This measures the moving light in the air independently of directly visible leaves.

The film decoded to 840 distinct frames with regular presentation timestamps, BT.709 colour and 48 kHz stereo. The offline capture took 333 seconds including encoding, overlapping some other checks. In the 5–6 second interval the bright fraction at the projected sun varied from zero to 77.6%. The light breaking through the crown is particularly clear on the way out at 10–11 seconds.

### Interactive performance

On the M5 Pro, a [1920 × 1080 WebKit replay](glint-1080.json) with one visible maple and clear sky took 112.014 seconds for 840 steps after 30 warm-up frames. The live worker was enabled. With GPU fences and one frame of overlap, median frame time was 138 ms and p95 was 253 ms. Only 94 frames met the 16.67 ms target. Median times were 4 ms for the tree, 6 ms for leaf updates and 127 ms for drawing including the GPU wait. These medians are independent. The 60 fps MP4 runs on a fixed frame clock. The interactive test missed that rate.

For the opening 100 frames, the same queued run measured 108 ms median and 179 ms p95. [Sunlit](glint-sunlit-1080.json) on the same part of the rail measured 101 and 236 ms. [Glint with rays disabled](glint-no-rays.json) measured 73 and 171 ms. [Synchronous readback](glint-sync-1080.json) on Glint measured 151 and 277 ms. These short sequential checks had high variance and are specific to this session. Disabling the shafts alone did not reach 60 fps. The default retains the full effect. The lighting panel can turn the shafts down.

The [fresh install](glint-package.json) type-checked the public options in strict TypeScript. Its [WebGL smoke test](glint-package-webgl.json) used four terrain tiles, a single maple, eight draw calls and a gust. Both the view and light group detached on disposal.

### Reproduction

Use the local WebKit runner described below. Run in a fresh output directory or choose fresh filenames for captures. The film commands refuse to replace an existing MP4.

```sh
node --test --test-concurrency=4 tests/*.test.js
node tools/check-package.mjs --offline --local-example
node tools/run.mjs "$base" verify glint-interactive 'tree&flight=glint&orbitAudit'
node tools/run.mjs "$base" verify glint-clouds-interactive 'tree&flight=glint&clouds&orbitAudit'
node tools/run.mjs "$example" minimal glint-package-webgl 'backlight'
node tools/run.mjs "$base" bench glint-1080 'tree&flight=glint&width=1920&frames=840&queued'
node tools/run.mjs "$base" bench glint-sunlit-1080 'tree&flight=sunlit&width=1920&frames=100&queued'
node tools/run.mjs "$base" bench glint-sync-1080 'tree&flight=glint&width=1920&frames=100'
node tools/run.mjs "$base" bench glint-no-rays 'tree&flight=glint&width=1920&frames=100&queued&rays=0'
node tools/glint-motion.mjs
node tools/quartet-score.mjs --glint
node tools/quartet-sound.mjs --glint
node tools/run.mjs "$base" film Glint-maple 'tree&flight=glint&species=maple&crown'
node tools/quartet-film.mjs --glint
node tools/quartet-audit.mjs --glint
node tools/glint-sun.mjs
```

## Sunlit

[Clear sky](../forest.html?flight=sunlit) · [Clouds](../forest.html?flight=sunlit&clouds) · [Flight replay](sunlit-paths.json) · [Clear film audit](sunlit-film.json) · [Cloud film audit](sunlit-clouds-film.json) · [Tests](sunlit-tests.txt) · [Package](sunlit-package.json)

Each local MP4 has 1,320 distinct frames, four chapters, a 3840 × 2160 drawing buffer, 60 Hz presentation timestamps and 48 kHz stereo. The two AAC tracks have matching SHA-256 hashes. The films use the same mechanical clock, branch springs, individual leaf geometry, contact updates, wind, camera and light. The second sky adds a drifting volume from the Cloud Lab noise data. Each shot has a fixed 32° lens. The viewer keeps turning for a full 33-second revolution. The film uses the backlit 5.5-second arc of each species.

| Start | Tree | Closest camera to aim point | Closest leaf-bearing span tip | Sun direction in frame |
| ---: | --- | ---: | ---: | ---: |
| 0 s | Red maple | 8.42 m | 4.76 m | 273 of 330 |
| 5.5 s | English oak | 9.22 m | 5.11 m | 274 of 330 |
| 11 s | Silver birch | 7.91 m | 5.50 m | 273 of 330 |
| 16.5 s | Weeping willow | 8.48 m | 4.37 m | 266 of 330 |

The source projects inside the frame for 1,086 pictures, or 18.1 seconds. Branches, leaves and clouds can obscure it. Distances use the mechanical replay at seed 19 and do not include the blade edges. The minimum distance to the aim point in [Breeze](breeze-paths.json) was 15.07–19.64 m depending on the species.

The [clear](sunlit-interactive.json) and [cloudy](sunlit-clouds-interactive.json) WebGL 2 checks ran on an Apple GPU. At a single held tick, the check switched the sky twice and sampled a 192 × 192 area. The second switch restored the first pixels exactly, with unchanged camera position, simulation time and leaf hinges. The two runs matched at five camera positions per species. All four trees passed both ways with zero WebGL errors.

The cloud layer affects the sky only and increases rendering cost. The offline captures advanced every mechanical tick. On this M5 Pro, concurrent 330-frame captures took 23–33 seconds per clear shot and 63–90 seconds per cloudy shot with overlapping jobs. Those times include encoding and do not estimate real-time playback.

Use the local WebKit runner documented below with fresh output names. Both cuts reuse the same audio file.

```sh
node --test --test-concurrency=4 tests/*.test.js
node tools/check-package.mjs --offline --local-example
node tools/run.mjs "$base" verify sunlit-interactive 'tree&flight=sunlit&orbitAudit'
node tools/run.mjs "$base" verify sunlit-clouds-interactive 'tree&flight=sunlit&clouds&orbitAudit'
node tools/quartet-score.mjs --sunlit
node tools/quartet-sound.mjs --sunlit
for tree in maple oak birch willow
do
  node tools/run.mjs "$base" film "Sunlit-$tree" "tree&flight=sunlit&species=$tree&crown"
  node tools/run.mjs "$base" film "Sunlit-Clouds-$tree" "tree&flight=sunlit&species=$tree&crown&clouds"
done
node tools/quartet-film.mjs --sunlit
node tools/quartet-film.mjs --sunlit --clouds
node tools/quartet-audit.mjs --sunlit
node tools/quartet-audit.mjs --sunlit --clouds
```

## Breeze

[Continuous orbit](../forest.html?flight=breeze) · [Camera and wind replay](breeze-paths.json) · [Interactive checks](breeze-interactive.json) · [Video timing](breeze-film.json) · [Tests](breeze-tests.txt)

`dist/Living-Forest-Breeze-4K60.mp4` makes one turn in 22 seconds. Each cut continues the previous azimuth. The interactive camera completes the whole turn on the selected tree. The wind keeps its own clock when the viewer holds, scrubs or loops the camera. The four shots use the standard trunk and branch stiffness and `leafBreeze: 1`. No pulse is scheduled. The changing background flow drives the span and leaf solvers continuously.

| Start | Tree | Simulated speed at trunk (m/s) | Camera to target (m) | Minimum collar margin |
| ---: | --- | ---: | ---: | ---: |
| 0 s | Red maple | 11.01–16.80 | 16.25–22.61 | 5.5% |
| 5.5 s | English oak | 8.38–17.24 | 17.91–25.11 | 5.2% |
| 11 s | Silver birch | 11.27–16.61 | 19.64–25.72 | 6.0% |
| 16.5 s | Weeping willow | 9.65–15.82 | 15.07–20.04 | 9.5% |

The margin measures the distance between the root centre and the bottom edge in the recorded 16:9 view. Upper leaves can leave the frame as the camera approaches the trunk. The 3840 × 2160 WebGL 2 capture has 1,320 distinct frames in the 256 × 144 grayscale decode, four chapters and 48 kHz stereo audio. The true audio peak was −9.5 dBFS.

Use the local runner described below and unused capture names.

```sh
node --test --test-concurrency=4 tests/*.test.js
node tools/run.mjs "$base" verify breeze-interactive 'tree&flight=breeze&orbitAudit'
node tools/quartet-score.mjs --breeze
node tools/quartet-sound.mjs --breeze
for tree in maple oak birch willow
do
  node tools/run.mjs "$base" film "Breeze-$tree" "tree&flight=breeze&species=$tree&crown"
done
node tools/quartet-film.mjs --breeze
node tools/quartet-audit.mjs --breeze
```

## Gale

[Interactive view](../forest.html?flight=gale) · [Wind and camera](gale-paths.json) · [Interactive checks](gale-interactive.json) · [Film audit](gale-film.json) · [Tests](gale-tests.txt) · [Package](gale-package.json)

`dist/Living-Forest-Gale-4K60.mp4` runs for 18 seconds. The WebGL 2 captures use seed 19, a 32° vertical lens, one original tree at a time and two gusts per shot. The camera advances by about ten percent, then pulls back. The centre of the root collar and every leaf-bearing span endpoint remain inside the frame. The smallest margin measured from the topmost endpoint to the top, the outermost endpoint to either side or the collar centre to the bottom was 6.62 percent of the corresponding dimension. The check uses span endpoints before occlusion and excludes the edges of the blades.

| Start | Tree | Mean wind (m/s) | Peak wind (m/s) | Trunk tip excursion (m) | Camera to target (m) |
| ---: | --- | ---: | ---: | ---: | ---: |
| 0 s | Red maple | 30.52 | 61.90 | 7.54 | 21.90–24.42 |
| 4.5 s | English oak | 33.05 | 74.66 | 7.33 | 24.15–26.98 |
| 9 s | Silver birch | 31.25 | 62.59 | 11.07 | 24.27–27.14 |
| 13.5 s | Weeping willow | 33.40 | 74.80 | 6.59 | 19.82–21.98 |

Excursion is the difference between the maximum and minimum world Z of the trunk tip during each shot. Speeds include turbulence and the travelling pulse at the trunk. These are deliberately exaggerated animation settings. The root joint retains its stiffness. The trunk flexes under load, and all daughter branches retain their own springs. The model limits rotation and keeps branches and blades attached even at these extreme speeds. It cannot predict storm damage.

The film has 1,080 distinct pictures in the 256 × 144 grayscale decode, four chapters, 48 kHz stereo and a true peak of −5.2 dBFS. The capture advances one fixed step per picture. The live frame rate depends on the host. Use the WebKit runner described below and unused capture names.

```sh
node --test --test-concurrency=4 tests/*.test.js
node tools/check-package.mjs --offline --local-example
node tools/run.mjs "$base" verify gale-interactive 'tree&flight=gale&orbitAudit'
node tools/quartet-score.mjs --gale
node tools/quartet-sound.mjs --gale
for tree in maple oak birch willow
do
  node tools/run.mjs "$base" film "Gale-$tree" "tree&flight=gale&species=$tree&crown"
done
node tools/quartet-film.mjs --gale
node tools/quartet-audit.mjs --gale
```

## Quartet and Squall

[Orbit](../forest.html?flight=orbit) · [Storm](../forest.html?flight=storm) · [Interactive orbit checks](quartet-interactive.json) · [Interactive storm checks](squall-interactive.json) · [Tests](quartet-tests.txt)

The 128-second `dist/Living-Forest-Quartet-4K60.mp4` has twelve chapters. Each opening portrait keeps the same mechanical clock across a camera cut at 12 seconds. The storm uses four slower camera passes with two travelling pressure fronts each. The camera slows most near peak load, with the eye and target independent of the bending wood. The [replay](quartet-paths.json) projects leaf-bearing span tips before masking or occlusion. The distances below measure the optical centre to the aim point.

| Tree | Portrait start | Camera order | Near focus | Storm start | Separate storm file |
| --- | ---: | --- | ---: | ---: | ---: |
| Red maple | 0:00 | Crown, leaves | 3.38–5.60 m | 2:00 | 0:24 |
| Silver birch | 0:24 | Leaves, crown | 3.82–5.34 m | 1:44 | 0:08 |
| English oak | 0:48 | Crown, leaves | 3.77–6.45 m | 1:36 | 0:00 |
| Weeping willow | 1:12 | Leaves, crown | 4.08–5.38 m | 1:52 | 0:16 |

### Storm response

The [storm replay](squall-paths.json) measures displacement from the initial settled pose in world units. Each row reports the largest distance across first-order branch endpoints, and separately across leaf-bearing fourth-order tips. Each eight-second sequence starts with a light breeze, builds to a sustained load and two gusts, then settles. At the last frame, the largest residual on a first-order branch was under 2 mm in all four runs. Every leaf-bearing span tip stayed inside the storm camera frustum. A blade edge can still leave the picture.

| Species | Peak simulated speed | First-order endpoint | Fourth-order tip |
| --- | ---: | ---: | ---: |
| English oak | 41.57 m/s | 1.59 m | 4.49 m |
| Silver birch | 42.64 m/s | 0.83 m | 1.63 m |
| Weeping willow | 47.37 m/s | 0.59 m | 2.23 m |
| Red maple | 47.44 m/s | 1.72 m | 3.94 m |

The sequence demonstrates the existing bounded elasticity and shielding model at artistic load settings. It does not predict damage in a real storm. Branches retain their lengths, joints have an angular limit and leaves stay attached. The sky and wind change between movements. There is no added rain, camera shake, optical blur or frame interpolation. Real-time contact feedback may vary with worker scheduling.

### Capture

[Film audit](quartet-film.json) · [Camera and wind](../orbit.js) · [Stereo synthesis](../tools/quartet-sound.mjs)

All 7,680 frames decoded. Each had a distinct SHA-256 digest after conversion to a 256 × 144 grayscale image. All 1,920 video packets in the standalone storm matched the end of the longer film byte for byte. Both files have a 60 Hz presentation timeline and 48 kHz stereo audio.

The offscreen WebKit runner advances one 60 Hz tick per image. WebGL 2 renders at 3840 × 2160 with a 4096-square shadow map. WebCodecs encodes the drawing buffer directly. The timestamp check allows two microseconds of conversion error. The MP4 join checks matching AVC configurations, then copies all video packets. Stereo wind follows simulated speed, the component along the camera's right axis and distance to the subject. The 32-second `dist/Living-Forest-Squall-4K60.mp4` has the same video as the last four chapters and a short audio fade-in.

Use the local WebKit runner described below and a loopback base URL with a trailing slash. The offline film path needs a WebCodecs AVC encoder. The interactive viewer only needs WebGL 2. Use fresh output names or a fresh capture directory when keeping older recordings.

```sh
node --test --test-concurrency=3 tests/*.test.js
node tools/run.mjs "$base" verify quartet-interactive 'tree&flight=orbit&orbitAudit'
node tools/run.mjs "$base" verify squall-interactive 'tree&flight=storm&orbitAudit'
node tools/quartet-score.mjs
node tools/quartet-score.mjs --storm
node tools/quartet-sound.mjs
for tree in maple birch oak willow
do
  node tools/run.mjs "$base" film "Orbit-$tree" "tree&flight=orbit&species=$tree&crown"
  node tools/run.mjs "$base" film "Squall-$tree" "tree&flight=storm&species=$tree&crown"
done
node tools/quartet-film.mjs
node tools/quartet-audit.mjs
```

## Rustle

[Watch the crown](../forest.html?flight=canopy) · [Disable the additional air field](../forest.html?flight=canopy&leafBreeze=0) · [API](../FOREST.md#one-tree-in-your-scene)

The [4K film audit](rustle-film.json) found 1,800 distinct frames in `dist/Living-Forest-Rustle-4K60.mp4`, with 30 seconds of 60 fps H.264 and stereo AAC. The AAC bitstream matches Crosswind. The [six-second comparison](rustle-comparison.json) in `dist/Living-Forest-Rustle-Comparison-60.mp4` places the earlier film on the left and the new film on the right. Both use the same 960 × 960 crop of the right branch from 3 to 9 seconds, at native scale and speed.

### What moves in light air

The [reference replay](rustle-off.json) and [new replay](rustle-on.json) use one seed 19 maple, the same 138 warm-up ticks, nine gusts and the same 30-second camera path. In the first lull, 97.79% of the reference leaf tips moved less than one pixel in half a second relative to their twig. With the new air field that fraction fell to 22.70%. Median hinge travel between these two endpoints increased from 0.33° to 6.33°.

The probe follows each blade's mesh centreline at its distal edge. It projects **both** poses into the later frame's camera using the later branch transform. That removes camera and branch motion. It uses all 42,438 instances, including occluded ones. The cutout can end before this reference point. These are projected displacements in a 3840 × 2160 image, independent of video compression. The last column isolates the final 1/60 s of each window.

| Interval | Earlier median (px) | New median (px) | New p90 (px) | Last step p95 (px) |
| --- | ---: | ---: | ---: | ---: |
| 1.18–1.68 s | 1.53 | 3.64 | 10.30 | 1.32 |
| 4.68–5.18 s | 0.13 | 2.39 | 6.57 | 0.78 |
| 8.50–9.00 s | 1.68 | 4.17 | 11.59 | 1.47 |
| 12.25–12.75 s | 0.20 | 2.60 | 6.63 | 0.81 |
| 15.77–16.27 s | 1.67 | 4.92 | 12.47 | 1.28 |
| 21.38–21.88 s | 0.19 | 2.28 | 6.51 | 0.77 |
| 25.75–26.25 s | 1.53 | 3.47 | 9.48 | 1.15 |
| 28.67–29.17 s | 0.22 | 2.38 | 6.29 | 0.71 |

A [separate comparison](rustle-wood.json) matched every branch endpoint and quaternion at all 1,800 frames. All 10,958,400 span poses and all reference wind speeds were identical.

The [four-species check](rustle-species.json) ran in WebGL 2 at 3840 × 2160, switched between all four species, checked a held camera and returned from the willow ground view. The [controls check](rustle-controls.json) includes worker response, growth rewind, gusts, camera takeover and disposal. The [studio](rustle-legacy.json) still opens and changes species. The [earlier leaf study](rustle-contact.json) retains both pinned pairs. All [84 tests](rustle-tests.txt) passed, including a repeat of the 513-leaf branch solve in light air. The [clean offline install](rustle-package.json) used strict TypeScript and the [independent example](rustle-minimal.json) rendered all 42,438 blades in a separate scene.

### Contact check

The original `crownAudit` uses a 0.15° p95 limit on the absolute second difference of a hinge angle per 60 Hz step. The [original camera and motion](rustle-contact.json) still pass. Applying that same check to `flight=canopy&crownAudit` with the extra wind **exceeds this limit** at 0.391° on blade 13805. Both pinned pairs still had zero detected crossings and the isolated branch matched the first pinned pair exactly. The historical check has not been relaxed.

To isolate contact effects we repeated the first 600 ticks with blades 13805 and 13808 in branch 572, then with each blade alone in its own solver. Each retained the same wind, original ID, shelter, size and spring coefficients. The columns show p95 of the absolute change in angular step in degrees. Contact ticks count frames with contact, including sustained contact. The measurements apply to this pair only.

| Weather | With neighbours, 13805 / 13808 | Alone, 13805 / 13808 | Contact ticks | Detected crossings |
| --- | ---: | ---: | ---: | ---: |
| [Wide shot](rustle-pair.json) | 0.564 / 0.497 | 0.685 / 0.558 | 410 / 600 | 0 |
| [Earlier gust schedule with the new air field](rustle-pair-legacy.json) | 0.391 / 0.393 | 0.708 / 0.571 | 476 / 600 | 0 |

Contact damped the p95 in these runs. A single tick can still show a sharper correction. At a distance the crown uses the existing approximate disk contacts, and intersections are possible. The air field is procedural and has no feedback from the moving leaves to the branches.

### Live performance

Apple M5 Pro, 18 CPU cores, 48 GiB, macOS 26.7.3. WebGL 2 in offscreen WebKit, one visible maple, 42,438 original leaves, 1920 × 1080 drawing buffer. Both runs used the live worker, the same wide flight and 30 warm-up steps followed by 1,800 measured steps with GPU fences. They ran sequentially after video encoding. System load can vary between runs. The timer has about 1 ms resolution.

| Motion | Median | p95 | Median leaf update | Within 16.67 ms |
| --- | ---: | ---: | ---: | ---: |
| [Original](rustle-reference.json) | 13 ms | 18 ms | 6 ms | 1,613 / 1,800 |
| [Breeze](rustle-queued.json) | 14 ms | 20 ms | 8 ms | 1,506 / 1,800 |

The live version exceeded the 60 fps budget on 294 frames. These timings measure throughput, excluding display refresh and video encoding. The film advances one 60 Hz tick per frame regardless of rendering time.

### Reproduction

Use the local WebKit runner and a base URL ending in a slash. Run the benchmarks separately from video encoding. The film command protects existing recordings against overwrites.

```sh
npm test
node tools/check-package.mjs --local-example --offline
node tools/rustle-check.mjs 0 --full
node tools/rustle-check.mjs 1 --full
node tools/rustle-check.mjs 1 --wood
node tools/rustle-contact.mjs
node tools/rustle-contact.mjs --legacy-weather
node tools/run.mjs "$base" verify rustle-controls 'tree&flight=canopy'
node tools/run.mjs "$base" verify rustle-species 'tree&flight=canopy&canopyAudit'
node tools/run.mjs "$base" bench rustle-reference 'tree&flight=canopy&width=1920&frames=1800&queued&leafBreeze=0'
node tools/run.mjs "$base" bench rustle-queued 'tree&flight=canopy&width=1920&frames=1800&queued'
node tools/sound.mjs --canopy
node tools/run.mjs "$base" film Living-Forest-Rustle-4K60 'tree&flight=canopy&crown&audio'
node tools/film-audit.mjs dist/Living-Forest-Rustle-4K60.mp4 --rustle
ffmpeg -hide_banner -loglevel error -n -ss 3 -i dist/Living-Forest-Crosswind-4K60.mp4 -ss 3 -i dist/Living-Forest-Rustle-4K60.mp4 -filter_complex '[0:v]crop=960:960:2216:672[left];[1:v]crop=960:960:2216:672[right];[left][right]hstack=inputs=2:shortest=1[out]' -map '[out]' -map 1:a:0 -t 6 -af 'afade=t=in:d=0.12,afade=t=out:st=5.7:d=0.3' -c:a aac -b:a 224k -c:v libx264 -preset fast -crf 14 -colorspace bt709 -color_trc bt709 -color_primaries bt709 -pix_fmt yuv420p -movflags +faststart dist/Living-Forest-Rustle-Comparison-60.mp4
```

## Crosswind

[Watch the whole crown](../forest.html?flight=canopy&leafBreeze=0) · [Compare the four species](canopy-species.jpg) · [Open the earlier leaf study](../forest.html?flight=leaves)

The [film check](canopy-film.json) decodes `dist/Living-Forest-Crosswind-4K60.mp4`. The 30-second shot uses the seed 19 maple and all 42,438 of its original leaves. Each of the 1,800 frames advances one mechanical tick and renders directly at 3840 × 2160. The 48 kHz stereo track uses wind speeds sampled from a separate deterministic replay. The camera makes a slow 34-degree arc around a fixed point. On the maple the horizontal distance from the trunk stays between 17.60 and 18.60 m. The earlier Folios camera remains available under Leaves.

The 60 Hz replay measured a wind range of 1.14–29.51 m/s at the trunk, 7.23 seconds below 4 m/s and four reversals of the lateral component. The largest deflection of a first-order maple branch tip was 0.87 m relative to its settled starting pose. The largest terminal twig displacement was 2.88 m. These values come from the model. Nine travelling pulses are superimposed on the changing background wind.

The [framing check](../tools/canopy-check.mjs) projects both ends of every leaf-bearing span on each tick. The minimum margin is the shortest perpendicular distance to a side plane of the camera frustum. This measures foliage supports, excluding the exposed trunk and individual leaf margins.

| Replay | Leaves | Minimum margin | Largest displacement of a first-order tip |
| --- | ---: | ---: | ---: |
| [Maple](canopy-maple.json) | 42,438 | 0.69 m | 0.87 m |
| [Birch](canopy-birch.json) | 45,973 | 0.73 m | 0.52 m |
| [Oak](canopy-oak.json) | 45,973 | 0.70 m | 0.82 m |
| [Willow](canopy-willow.json) | 87,378 | 0.78 m | 0.29 m |

[80 Node tests](canopy-tests.txt) passed. The [offscreen WebGL 2 replay](canopy-species.json) checked species changes, three camera positions per tree, pausing, replay and the willow ground view at 3840 × 2160. The [control checks](canopy-controls.json) covered direct rendering, camera takeover, gusts, growth rewind and cleanup. The film uses synchronous contacts and a 4096-square shadow map. Real-time playback uses the existing worker and display-dependent shadow resolution. Encoding at 60 fps does not measure live frame rate. Extreme wind settings and other seeds can change framing.

Reproduce with the WebKit runner and local base URL described below. Use an unused output filename when recording another copy.

```sh
npm test
for species in maple birch oak willow
do
  node tools/canopy-check.mjs "$species"
done
node tools/run.mjs "$base" verify canopy-controls 'tree&flight=canopy'
node tools/run.mjs "$base" verify canopy-species 'tree&flight=canopy&canopyAudit'
node tools/sound.mjs --canopy
node tools/run.mjs "$base" film Living-Forest-Crosswind-4K60 'tree&flight=canopy&crown&audio&leafBreeze=0'
node tools/film-audit.mjs dist/Living-Forest-Crosswind-4K60.mp4 --canopy
```

## Folios · 1.10.0

[Play the shot](../forest.html?flight=leaves) · [Watch the willow touch the floor](../forest.html?flight=leaves&species=willow&ground&lighting=gold) · [Watch the tiled slope](../forest.html?flight=leaves&species=willow&ground&slope&lighting=gold)

The [local film](folio-film.json) is `dist/Living-Forest-Folios-4K.mp4`. A single moving camera follows the seed 19 maple with 42,438 leaves, without a cut to the trunk. The [veins frame](folio-veins.jpg) is from the encoded movie. Decoding gave 900 distinct frames, no adjacent repeats, 3840 × 2160 H.264 at 30 fps for 30 seconds, BT.709 and 48 kHz stereo AAC. Capture advances two fixed 60 Hz simulation steps per frame. The recording uses synchronous contacts and a 4096-square shadow map. The desktop viewer uses a worker and a 2048-square map, so individual contacts and shadow edges can differ.

[Four species](folio-species.json) ran in WebGL 2 at 3840 × 2160, each under seven sky presets with five points on the camera track. Images below show the natural cutout, triangular folds, vein field and returning pigment. Each row follows one specimen. The [lighting panel](folio-lights.json), [studio](folio-legacy.json) and [camera, motion, growth rewind and cleanup checks](folio-controls.json) also passed. The [two reference pairs](folio-match.json) retained their isolated solver response with no measured intersections in 600 and 150 poses respectively. The narrow phase refines at most 72 neighbouring leaves. Other contacts still use the disk approximation.

![Maple, birch, oak and willow under Golden hour](folio-four.jpg)

### Willow contact

We replayed 138 settling ticks followed by the first 360 weather ticks at 60 Hz. The slope uses a 25% grade with a sinusoidal cross-slope variation of 5 cm on triangles spaced 25 cm apart. The [original replay](folio-before.jsonl) and [updated replay](folio-after.jsonl) test the signed normal distance from every non-trunk tip to the surface, subtracting the local wood radius. One negative tip at one tick counts as one penetration sample. The last column is the maximum magnitude of the second position difference for tips within 25 cm of the surface, a measure of abrupt motion.

| Willow 19 | Minimum clearance before / after | Negative samples before / after | Peak second difference before / after |
| --- | ---: | ---: | ---: |
| Stage | −111.7 / +4.1 mm | 1,764 / 0 | 313.6 / 25.3 mm |
| Hill | −147.0 / +4.4 mm | 9,385 / 0 | 459.8 / 93.4 mm |

[Folded blade measurements](folio-blades.json) cover 101 leaves on spans 76–82. For each surface we checked 436,320 vertex samples and as many triangle centroids. The minimum vertex clearance exceeded 2.6 mm on both surfaces. Maximum disagreement between the local solver mesh and an independent reconstruction of the fold was below 0.15 micrometres. This is a CPU comparison. The separate [WebGL inspection](folio-grade.jpg) uses the same terrain profile with two tile boundaries under the spray. The checks do not cover every point inside a triangle, every leaf, every seed or arbitrary cliffs. Strong wind can still produce abrupt accelerations and crowded leaves can intersect.

### 1080p replay

Apple M5 Pro, 18 CPU cores, 48 GiB, macOS 26.7.3, offscreen WebKit, WebGL 2. Each run rendered one visible tree at 1920 × 1080 over 1,800 steps after 30 warm-up frames. All four used the same 30-second leaf flight, with framing adapted to the species. The queued runs use GPU fences with two frames in flight. The final run reads back a pixel every frame. Measurements are rounded to milliseconds. These timings exclude video encoding and do not measure display refresh.

| Tree | Leaves | Median | p95 | Frames within 16.67 ms |
| --- | ---: | ---: | ---: | ---: |
| [Maple](folio-queued.json) | 42,438 | 9 ms | 16 ms | 1,722 |
| [Oak](folio-oak.json) | 45,973 | 7 ms | 11 ms | 1,797 |
| [Birch](folio-birch.json) | 45,973 | 6 ms | 11 ms | 1,800 |
| [Willow](folio-willow.json) | 87,378 | 10 ms | 14 ms | 1,792 |
| [Maple with synchronous readback](folio-1080.json) | 42,438 | 11 ms | 17 ms | 1,693 |

[76 Node tests](folio-tests.txt) passed. A [clean offline installation](folio-package.json) of `dist/living-forest-1.10.0.tgz` checked strict TypeScript, both simulation entry points and the branch solver. The [independent client](folio-minimal.json) displayed the maple on its own slope in seven draw calls, then detached the tree and lighting with no GL error.

To reproduce, use the local WebKit runner and base URL described below. The film command writes a new file and refuses to overwrite an existing movie.

```sh
npm test
node tools/floor-study.mjs
node tools/blade-floor.mjs
node tools/check-package.mjs --offline --local-example
node tools/run.mjs "${base}examples/minimal/" minimal folio-minimal
shot='tree&flight=leaves&lighting=gold&elevation=66&bearing=-98&exposure=-0.6'
node tools/run.mjs "$base" verify folio-species 'tree&flight=leaves&lighting=gold&folioAudit'
node tools/run.mjs "$base" verify folio-controls "$shot"
node tools/run.mjs "$base" verify folio-match 'tree&crownAudit'
node tools/run.mjs "$base" stills folio-grade 'tree&flight=leaves&lighting=gold&species=willow&ground&slope&shots=0,3,7,10,13,17,20,23,28'
node tools/run.mjs "$base" bench folio-queued "$shot&width=1920&frames=1800&queued"
node tools/run.mjs "$base" bench folio-1080 "$shot&width=1920&frames=1800"
for species in willow oak birch
do
  node tools/run.mjs "$base" bench "folio-$species" "$shot&width=1920&frames=1800&queued&species=$species"
done
node tools/sound.mjs --wind
node tools/run.mjs "$base" film Living-Forest-Folios-4K "$shot&crown&audio"
node tools/film-audit.mjs dist/Living-Forest-Folios-4K.mp4 --leaves
```

## First Sun · 1.9.0

[Play the dawn shot](../forest.html?flight=branches&lighting=dawn) or [hold the camera to compare the lights](../forest.html?flight=branches&lighting=dawn&t=27&hold&lightsPanel). Use I to open the light palette. Right-drag on the canvas to aim the sun. The eighth thumbnail restores the studio. The original [branch flight under studio lights](../forest.html?flight=branches&lighting=studio) remains available.

### Clear sky

[The preset comparison](sky-parity.json) checks the entire linear lighting table and all seven direction vectors against Lovis Odin's local Cloud Lab engine. [The public module](../forest/sky.js) includes the original clear sky gradient, halo, emitter profiles and film curve, with the [Cloud Lab license](../forest/CLOUD-LAB-LICENSE.txt). No density field, cloud textures, vapour or cloud renderer are required. The surface response uses Three.js lighting and a separate transmission term for the leaves. The clear-air pass samples visibility in the tree shadow map up to the visible surface. Its fog distance and fill levels are tuned to the scale of a single maple. The result can have visible sampling grain around a strongly backlit crown.

[The WebKit comparison](sky-presets.json) checked seven distinct 3840 × 2160 views without advancing the simulation or moving the camera. All eight previews decoded. The check changed all six adjustments, moved the source with a pointer, verified the resulting direction, switched to Studio and back, hid the controls and disposed the shadow target, sky geometry and sky material exactly once. Disabling shafts changed the red channel by more than three levels on 6,768,678 pixels in the held dawn view. This checks that the effect reaches the drawing buffer. It is not a radiometric calibration.

The [local H.264 film](sky-film.json) is `dist/Living-Forest-First-Sun-4K.mp4`. It has 900 distinct frames in 30 seconds at 3840 × 2160, 30 fps with 48 kHz stereo. Review included the maximum luma change at frame 449 and the last backlit frames. The image comes directly from the WebGL canvas without temporal smoothing, vignette or bloom. [Direct output and controls](sky-controls.json) include the leaf macro, quarter speed, wire, clay, bare wood, gusts, growth rewind and cleanup.

### Timings and checks

Apple M5 Pro, 18 CPU cores, 48 GiB memory, macOS 26.7.3, offscreen WebKit and WebGL 2. One detailed maple with 42,438 leaves. Each run used the same 30-second flight in Pastel dawn at an actual 1920 × 1080, following 30 warm-up frames. The film encoder was idle. WebKit times have about 1 ms resolution.

| Run | Median | p95 | Within 16.67 ms | Elapsed |
| --- | ---: | ---: | ---: | ---: |
| [GPU fences, two frames in flight](sky-queued.json) | 9 ms | 14 ms | 1,781 / 1,800 | 16.913 s |
| [Synchronous readback each frame](sky-1080.json) | 14 ms | 22 ms | 1,127 / 1,800 | 27.141 s |

The second run's 490 wide frames had a median of 19 ms and p95 of 23 ms. They include views towards the sun where most rays sample the shadow map. Neither run measures refresh on a physical display. These results cannot establish a speedup over a different run or guarantee 60 Hz. Contact calculations and the limitations measured in 1.8 remain unchanged.

[72 tests](sky-tests.txt) passed. A [clean offline installation](sky-package.json) checked all seven presets, strict TypeScript and the Node entry points. The [independent client](sky-minimal.json) imported only public package exports, rendered the tree and its own sloping terrain under Golden hour in seven draws at 3840 × 2160 and detached both tree and light without a GL error.

To reproduce, use the same runner and local base URL as in the branch section. Generate the wind soundtrack once before recording.

```sh
npm test
node tools/check-package.mjs --offline --local-example
node tools/run.mjs "${base}examples/minimal/" minimal sky-minimal
node tools/run.mjs "$base" verify sky-presets 'tree&lighting=dawn&flight=branches&t=27&hold&lightAudit'
node tools/run.mjs "$base" verify sky-controls 'tree&flight=branches&lighting=dawn'
node tools/run.mjs "$base" bench sky-queued 'tree&flight=branches&lighting=dawn&width=1920&frames=1800&queued'
node tools/run.mjs "$base" bench sky-1080 'tree&flight=branches&lighting=dawn&width=1920&frames=1800'
node tools/run.mjs "$base" film Living-Forest-First-Sun-4K 'tree&crown&audio&flight=branches&lighting=dawn'
node tools/film-audit.mjs dist/Living-Forest-First-Sun-4K.mp4 --sunrise
```

## Branch growth · 1.8.0

[Follow the lower branch](../forest.html?flight=branches&lighting=studio), [inspect the bare crown](../forest.html?flight=branches&lighting=studio&bare&t=29.9&hold) or [compare the two models](branches.html). The [research notes](../GROWTH.md) distinguish the botanical observations from the approximations. The comparator uses the same seed, wind steps, camera and studio lighting in each half. Its [14 combinations](limbs-compare-tested.json) include seven untextured views with both trees bare.

### Anatomy and motion

The [UHD control test](limbs-controls.json) counted 12 main limbs, 84 second-order axes, 420 third-order axes and 1,260 terminal twigs. The wood includes 517 joins to continuing leaders, 789 short shoots, 5,272 buds and 126 scars. It uses 947,109 vertices and 1,680,511 triangles including the stem and foot. Angle, light estimate, radius and downstream foliage inform the shape. The detailed maple keeps 6,088 mechanical spans. The additional surface does not change their mass or the contact geometry. Branch ends, contours and posture remain approximate.

The [first reference pair](limbs-match.json) followed the isolated surface solver for 600 steps at 60 Hz with zero maximum difference in hinge angle, curvature or twist. It responded to contact in 593 steps. On the second pair the solver responded 77 times in 150 measured steps after the handover. Neither pair showed a detected blade crossing. The [whole-tree audit](limbs-whole.json) found 26,889, 28,740 and 27,918 intersecting pairs at steps 0, 180 and 360 respectively. It tests leaf triangles and cutouts, including occluded foliage, and excludes petioles. Detailed physics covers at most 72 blades at a time. Whole-tree contacts remain approximate and the worker is asynchronous.

The [film](limbs-film.json) in `dist/Living-Forest-Branches-UHD.mp4` decodes to 900 distinct 3840 × 2160 H.264 frames at 30 fps and 48 kHz stereo over 30 seconds. The renderer used two 60 Hz substeps per recorded frame and the same camera as the live scene. The dolly holds the first collar in view, tracks the main limb into the autumn leaves and reveals the entire tree. Review included the largest frame-to-frame luma change at frame 467. There is no depth blur, motion blur, vignette or intermediate lens pass.

### Timings

Apple M5 Pro, 18 CPU cores, 48 GiB unified memory, macOS 26.7.3. WebKit with WebGL 2, 1920 × 1080 drawing buffer, one visible red maple, 42,438 blades, seed 19. Both runs replay the same 30 seconds in 1,800 simulation steps following 30 warm-up frames. Timing resolution is about 1 ms. The film encoder had finished before these runs.

| Measurement | Median | p95 | Within 16.67 ms | Wall clock |
| --- | ---: | ---: | ---: | ---: |
| [One pixel read back per frame](limbs-1080.json) | 15 ms | 21 ms | 1,123 | 28.559 s |
| [Two frames in flight, GPU fences and final drain](limbs-queued.json) | 10 ms | 15 ms | 1,754 | 19.660 s |

These measure offscreen throughput and include simulation, leaf updates, shadows and the colour pass. Actual display pacing depends on the host, window and GPU. The synchronous run misses the 60 Hz budget on 677 steps. Both passes use the full maple throughout the shot. No throughput estimate for a populated landscape follows from these numbers.

### Regression checks

[69 tests](limbs-tests.txt) passed. They cover the new ring joins and pose indices, rest-space planning, petiole roots, camera clearance, deterministic growth, slope, hollow and tile boundaries as well as the existing solver. [The studio](limbs-legacy.json) exercised all four species. [The branch study](limbs-study.json) released all four geometries and seven textures. Whole-tree tests checked bare and clay modes, direct rendering, wind, growth rewind, resource disposal and camera takeover. [A fresh installation of the private tarball](limbs-package.json) passed strict TypeScript and a Node smoke test. The [independent browser client](limbs-minimal.json) rendered all 42,438 leaves above its own terrain at 3840 × 2160 with six draws and no GL error.

To repeat on macOS, serve the checkout at a loopback HTTP URL and set `base` to the root URL including the trailing slash. Use an unused film name if the MP4 already exists. The sound and WebKit tools write temporary files under `/private/tmp/forest-qa`.

```sh
mkdir -p /private/tmp/forest-qa dist
swiftc -O tools/WebKit.swift -o /private/tmp/forest-qa/Runner
npm test
node tools/check-package.mjs --offline --local-example
node tools/run.mjs "${base}examples/minimal/" minimal limbs-minimal
node tools/run.mjs "$base" verify limbs-controls 'tree&flight=branches'
node tools/run.mjs "$base" verify limbs-study 'branch'
node tools/run.mjs "$base" verify limbs-match 'tree&crownAudit'
node tools/run.mjs "$base" verify limbs-whole 'tree&flight=branches&allBlades'
node tools/run.mjs "$base" legacy limbs-legacy
node tools/run.mjs "$base" sample Branches 'tree&limbs&crown&width=1920&frames=0,2,3,8,9,12,13'
node tools/run.mjs "$base" sample Cast 'tree&limbs&crown&bare&clay&width=1920&frames=0,2,3,8,9,12,13'
node tools/run.mjs "$base" bench limbs-1080 'tree&flight=branches&width=1920&frames=1800'
node tools/run.mjs "$base" bench limbs-queued 'tree&flight=branches&width=1920&frames=1800&queued'
node tools/sound.mjs --wind
node tools/run.mjs "$base" film Living-Forest-Branches-UHD 'tree&crown&audio&flight=branches'
node tools/film-audit.mjs dist/Living-Forest-Branches-UHD.mp4 --branches
```

## Wood in relief · 1.7.0

[Follow the wood in raking light](../forest.html?flight=relief), [follow the original leaf](../forest.html?flight=wind) or [compare the studio renders](relief.html). The slider uses matched cameras and identical simulation steps on the previous and current maple. M removes the wood textures in the live scene. It leaves the carved vertices in place. The comparison slider and its [six view combinations](bark-compare-tested.json) were exercised in WebKit.

The [wood film](relief-film.json) and [original flight with new bark](bark-film.json) each decode to 900 distinct frames in 30 seconds at 3840 × 2160, 30 fps, with 48 kHz stereo. Both use the complete seeded tree in WebGL 2. The films use two simulation steps per output frame. There is no lens pass or blur. The source material for the wood is [Bark Brown 02](../forest/assets/README.md), a CC0 reference. Neither the dimensions of individual cracks nor the species in the photographs are calibrated to a particular red maple.

The shaft has 409,088 triangles. The [complete wood mesh](bark-controls.json) has 543,328 triangles including the branch collars, twigs and root flare. Displacement runs once before capture, along local normals. A smooth normal field then follows the carved surface. Further lighting detail comes from smaller scale normal samples. The clay setting retains the measured height and the directional lighting. The original 6,088 spans and 42,438 blades still move. The [two pinned leaves](bark-match.json) matched the reference solver over 600 steps with maximum error zero and no detected crossings. Detailed contact remains local. This check says nothing about crossings elsewhere inside the canopy.

The [STL check](relief-solid.json) reads the exported binary, verifies oriented edges and normals, rejects zero-area triangles and checks the Euler characteristic and positive volume. The 160 mm section is 59.81 × 67.12 mm across. It uses 151,552 triangles and has zero open edges. The cut retains horizontal relief and lean from the rendered stem. The export levels the rings, joins the wrap and caps the two ends. It has not been physically printed or tested for a particular printer.

### WebGL 2 timings

Measured on 13 December 2026 on an Apple M5 Pro with 18 CPU cores and 48 GB unified memory, macOS 26.7.3, offscreen WKWebView, Three.js r171. One complete maple was submitted at each of 1,800 fixed steps on each path. The real drawing buffer was 1920 × 1080. Times include simulation, leaf dynamics and drawing after 30 warm-up steps. Asset loading and shader compilation are outside the timed loop.

| Path and GPU synchronization | Median | 95th percentile | Frames within 16.67 ms | Total time |
| --- | ---: | ---: | ---: | ---: |
| [Relief, read back one pixel per frame](relief-1080.json) | 15 ms | 20 ms | 1,239 | 30.363 s |
| [Original, read back one pixel per frame](bark-1080.json) | 12 ms | 17 ms | 1,649 | 23.452 s |
| [Relief, up to two frames in flight](relief-queued.json) | 8 ms | 12 ms | 1,790 | 14.954 s |

The first relief run includes a 179 ms stall on step 1,485. The second relief run waits on GPU fences and includes the final drain. These are offscreen measurements. Neither proves sustained 60 Hz on a display. The 4K files are offline captures. The dense surface is intended for a single featured maple. The population experiment keeps its own geometry.

[64 automated tests](bark-tests.txt) passed, including the seam, terrain samples on a bank, in a hollow and at a four-tile junction, growth rewind and the original leaf masks. [Studio tests](bark-legacy.json) exercised all four species. The [live test](bark-controls.json) checked direct UHD output, clay mode, motion, growth and idempotent cleanup of the four GPU wood and contact textures. A [fresh installation](bark-package.json) passed strict TypeScript and Node checks. The [independent example](bark-minimal.json) rendered all leaves on its own terrain at 3840 × 2160 in six draws with no WebGL error.

### Local reproduction

Set `base` to the loopback HTTP URL of the repository with a trailing slash. Use unused output names or a clean output directory for the films.

```sh
mkdir -p /private/tmp/forest-qa dist
swiftc -O tools/WebKit.swift -o /private/tmp/forest-qa/Runner
npm test
node tools/check-package.mjs --offline --local-example
node tools/run.mjs "${base}examples/minimal/" minimal bark-minimal
node tools/run.mjs "$base" verify bark-controls 'tree&flight=relief'
node tools/run.mjs "$base" verify bark-match 'tree&crownAudit'
node tools/run.mjs "$base" legacy bark-legacy
node tools/run.mjs "$base" bench relief-1080 'tree&flight=relief&width=1920&frames=1800'
node tools/run.mjs "$base" bench relief-queued 'tree&flight=relief&width=1920&frames=1800&queued'
node tools/run.mjs "$base" bench bark-1080 'tree&width=1920&frames=1800'
node tools/run.mjs "$base" sample Sculpted 'tree&crown&bark&width=1920&frames=0,1,2,3,4,5'
node tools/run.mjs "$base" verify Living-Forest-Relief-160mm 'tree&solid'
node tools/solid-audit.mjs
node tools/sound.mjs --wind
node tools/run.mjs "$base" film Living-Forest-Relief-4K 'tree&crown&audio&flight=relief'
node tools/run.mjs "$base" film Living-Forest-Bark-4K 'tree&crown&audio'
node tools/film-audit.mjs dist/Living-Forest-Relief-4K.mp4 --relief
node tools/film-audit.mjs dist/Living-Forest-Bark-4K.mp4 --bark
```

## Whole maple · 1.6.0

[Fly through the complete tree](../forest.html?flight=wind) or [start in quarter speed](../forest.html?flight=wind&slow). The [public API](../FOREST.md) and [minimal example](../examples/minimal/main.js) use the same full-crown motion. The [local film](crown-film.json) is `dist/Living-Forest-Crown-4K.mp4`. It contains 900 distinct frames in 30 seconds, 3840 × 2160 at 30 fps, stereo at 48 kHz. Both simulation substeps run between output frames. The renderer draws the 6,088 original spans and 42,438 individually folded leaves directly, without reducing leaf count, resolution or texture detail as the camera moves.

### Motion and limits

[Compare the isolated branch with the full crown](crown-match.json). Start the same maple at seed 19, wind 10 and heading −24°, settle for 138 steps and send both views the same wind sequence. With leaf 13808 pinned, the maximum absolute difference across the hinge angle, curvature and twist of leaves 13805 and 13808 was zero over 600 steps at 60 Hz. There were 593 steps with a contact response. An independent triangle and cutout traversal detected no crossings on that pair. After retargeting 14200 and allowing 30 transition steps, its pair with 14205 had 77 contact responses and zero detected crossings in the next 150 steps.

[All blades](crown-surfaces.json) are counted independently, including hidden faces. The three live poses sampled at the opening and after 180 and 360 steps still had 26,889, 28,842 and 27,919 intersecting blade pairs respectively. These totals include visible surfaces inside the crown even when they are occluded from the camera. The counts omit petioles and measure discrete intersections. They can vary with asynchronous worker timing. The precise solver is local to a maximum of 72 blades. Whole-tree disk contacts are an approximation. The close-up result cannot be extrapolated to the entire crown.

The [control test](crown-controls.json) verified quarter speed, the direct UHD drawing buffer, hole masks, wind, orbit takeover, growth rewind and view removal. The [56 tests](crown-tests.txt) include a translated and rotated tree, camera selection and the contact budget. [Sampling tests](crown-sampling.txt) also ran after moving the synchronous fallback beside the worker. [Clean package installation](crown-package.json) included TypeScript strict mode. The [UHD example](crown-minimal.json) used all 42,438 curvature values, made six draw calls and detached cleanly.

### WebGL 2 timings

Apple M5 Pro, macOS 26.7.3, offscreen WebKit, WebGL 2. One visible maple. Times include tree simulation, leaf response, shadow and colour rendering, and synchronous pixel readback. Each pass warms up for 30 steps. WebKit's clock has approximately 1 ms resolution. The machine was under varying concurrent load. The offscreen test cannot establish the on-screen refresh rate.

The same first 360 frames at 1920 × 1080 took [16 ms median, 22 ms p95](crown-compare.json) with the previous streamed disk solver and [25 ms median, 34 ms p95](crown-first.json) for the first attempt with 128 detailed leaves and separate array passes. Fusing the spring update with the wind traversal and using 72 local blades brought this to [17 ms median, 21 ms p95](crown-second.json). The close-up replay above checks that reducing the neighbourhood preserved the two featured blades.

| Same 1,800 fixed steps, 1920 × 1080 | Median | p95 | Leaf update median | Within 16.67 ms |
| --- | ---: | ---: | ---: | ---: |
| [Original disk response](crown-reference.json) | 16 ms | 23 ms | 5 ms | 1,029 |
| [Full crown with local refinement](crown-1080.json) | 18 ms | 27 ms | 6 ms | 663 |

The refined view used a local solver on 544 steps and only the lightweight per-leaf motion on 1,256 steps. Its first pass included three large stalls of 527, 452 and 956 ms on frames 153, 157 and 158. They are included in the results. The measurements do not support a claim of sustained 60 fps.

The [repeat of the first 360 frames](crown-opening.json) stayed at or below 22 ms over frames 144–168. Its maximum for the entire opening was 31 ms. The original stalls could not be reproduced. The cause is undetermined.

A [separate throughput measurement](crown-queued.json) allowed two frames in flight and waited for WebGL fences instead of blocking on pixel reads each frame. It completed 1,800 frames in 29.914 s, averaging 60.2 fps. Median time was 14 ms and p95 was 29 ms, with a maximum of 123 ms. This is offscreen throughput. It includes the final fence wait and does not measure monitor presentation.

### Reproduce the whole-tree checks

Use the WebKit host and server described below. Set `base` to the repository root on the local server. The movie command protects existing files, so use a fresh output name when recording again.

```sh
npm test
node tools/check-package.mjs --local-example
node tools/run.mjs "$base" verify crown-controls 'tree'
node tools/run.mjs "$base" verify crown-match 'tree&crownAudit'
node tools/run.mjs "$base" verify crown-surfaces 'tree&allBlades'
node tools/run.mjs "$base" bench crown-1080 'tree&width=1920&frames=1800'
node tools/run.mjs "$base" bench crown-reference 'tree&width=1920&frames=1800&reference'
node tools/run.mjs "$base" bench crown-opening 'tree&width=1920&frames=360'
node tools/run.mjs "$base" bench crown-queued 'tree&width=1920&frames=1800&queued'
node tools/sound.mjs --wind
node tools/run.mjs "$base" film Living-Forest-Crown-4K 'tree&audio&crown'
node tools/film-audit.mjs dist/Living-Forest-Crown-4K.mp4 --crown
```

## Contact and release · 1.5.0

[Watch Dance](../branch.html?shot=dance) or [inspect the sliding contact from the edge](../branch.html?shot=side&slow). Press S to toggle quarter speed or use the period key to pause and advance one step. The wind and contact solver always step at 60 Hz. Both studies keep the original 513 blades on maple branch 572. The 42,438-leaf tree and studio retain their existing solver.

- `dist/Living-Forest-Release-4K.mp4` follows 14200 and 14205. The [WebKit replay](dance-release.json) measured a contact response on 252 of 600 steps. Watch the longer contacts around 1.4, 2.8, 4.4, 6.2, 8.4 and 9.6 seconds. [Film check](dance-release-film.json).
- `dist/Living-Forest-Dance-4K.mp4` shows 13805 and 13808. The left half replays [pose data](dance-v140-poses.json) from the archived 1.4.0 simulation. The right half runs 1.5.0. Both halves draw the original meshes in WebGL with the same camera, clock, lighting and wind. Initial contact can settle into a different pose. The [new solver](dance-pair.json) responded on 593 of 600 steps. [Film check](dance-film.json).

Each 10-second movie has 600 distinct decoded frames at 3840 × 2160, 60 fps, with stereo audio. Neither pair had a detected intersection on any of the 600 new poses. This is a discrete test of the opaque blade regions. It excludes petioles, gaps between simulation steps and all trees outside the study. The interactive Compare button still uses disks on the left.

### What changed around 9 seconds

The [earlier run](dance-before.json) and [current run](dance-after.json) use the same seed 19, 138 settling steps, wind sequence and zero-based film indices. At frames 540 and 541 the smaller blade's signed hinge step went from −1.264° to +2.028° in 1.4.0. The steps are now +0.132° and +0.156°. The table uses the 95th percentile of the absolute second difference between consecutive poses. For the tip, we measure the length of the 3D second difference at the same opaque texel of the folded blade. This includes branch motion and excludes camera motion.

| Over 600 poses at 60 Hz | 1.4.0 | 1.5.0 |
| --- | ---: | ---: |
| Small blade 13805, hinge | 2.91882° | 0.06452° |
| Small blade 13805, tip | 6.227 mm | 1.922 mm |
| Large blade 13808, hinge | 0.07271° | 0.06768° |
| Large blade 13808, tip | 2.007 mm | 2.044 mm |
| All 513 hinges | 0.8908° | 0.0954° |
| Crossing pairs summed over 100 poses | 2,828 | 2,631 |

The smaller blade kept its wind-driven movement. Median tip displacement over half-second windows changed from 213.15 to 212.55 mm. The larger blade had a small increase in tip acceleration. The tests do not establish the same result for every leaf or species.

### Longer replay and cost

With eleven gusts over 30 seconds, the [independent audit](dance-contacts.json) counted 7,866 pairs over 300 samples, down from [8,238](branch-contacts.json) for 1.4.0. That leaves 26.22 crossing pairs on average per sampled pose. The disk reference had 25,645. Each sample counts a pair at most once, including those outside the camera view. The same pair can recur in successive samples. Clusters remain the most difficult case.

[Offscreen WebKit](dance-1080.json) on the Apple M5 Pro, macOS 26.7.3, WebGL 2, 1920 × 1080, one visible maple branch, 513 blades, 30 warm-up steps and 1,800 measured steps. The surface solve took 7 ms median and 8 ms p95. Including the disk control, tree, rendering and synchronous readback, the median was 13 ms and p95 was 17 ms. 1,688 of 1,800 frames fit within 16.67 ms. The maximum was 191 ms. This measures offscreen work and provides no guarantee of display refresh.

[Tests](dance-tests.txt) cover both pairs, mask bounds, the gust regression, friction and deterministic replay. [Controls and disposal](dance-controls.json) include quarter speed, stepping, switching views and zero remaining WebGL geometries or textures. The [private tarball](dance-package.json) passed strict TypeScript and Node checks in an empty project. The [minimal WebGL example](dance-minimal.json) rendered at UHD and detached its tree.

### Reproduce this version

Use the local WebKit host and `base` URL described below. `tools/dance.mjs` accepts an optional unpacked package path and an optional new JSON path for the two reference poses per frame. The checked-in pose data is sufficient for rendering the comparison. Choose fresh movie filenames on repeat runs.

```sh
node tools/dance.mjs 600
node tools/branch-study.mjs 1800 572 .42 6
node tools/check-package.mjs --offline --local-example
node tools/run.mjs "$base" verify dance-pair 'branch&width=1920&pairAudit'
node tools/run.mjs "$base" verify dance-release 'branch&width=1920&pairAudit&solo'
node tools/run.mjs "$base" verify dance-controls 'branch&width=1920'
node tools/run.mjs "$base" bench dance-1080 'branch&width=1920&frames=1800'
node tools/sound.mjs --wind
node tools/run.mjs "$base" film Living-Forest-Release-4K 'branch&width=3840&solo'
node tools/run.mjs "$base" film Living-Forest-Dance-4K 'branch&width=3840&compare&dance'
node tools/film-audit.mjs dist/Living-Forest-Release-4K.mp4 --solo
node tools/film-audit.mjs dist/Living-Forest-Dance-4K.mp4 --dance
```

To replay the locally archived version, use a fresh temporary directory.

```sh
previous=$(mktemp -d)
tar -xzf dist/living-forest-1.4.0.tgz -C "$previous" --strip-components=1
node tools/dance.mjs 600 "$previous" "$previous/poses.json"
```

## Leaf contacts · 1.4.0

[Inspect the edge of two leaves](../branch.html?shot=side&compare) or [compare the whole branch](../branch.html?compare). Both views render the same tree with the same camera. Neither changes the other's physical state. The 30-second maple and the population experiments remain available separately.

The [node replay](branch-contacts.json) measured maple 19, branch 572, after 138 settling steps. All 513 blades retained their original IDs, masks, petioles and wind exposure. Both solvers advanced at 60 Hz on the same poses for 30 seconds. At every sixth step, an independent traversal rebuilt all folded meshes, intersected the triangles and checked the 1024² coverage masks without using the solver's candidate pairs or empty-block acceleration. The measurement ignores petioles. It counts a pair once per sample when any two opaque blade triangles cross, even out of view.

| Over 300 sampled poses | Original disks | Flexible surfaces |
| --- | ---: | ---: |
| Total crossing pairs over the samples | 25,645 | 8,238 |
| Mean crossing pairs per sample | 85.48 | 27.46 |
| Node solver time, median | 0.38 ms | 6.80 ms |
| Node solver time, p95 | 0.61 ms | 9.03 ms |

**67.88% fewer crossings** on this branch. This is a joint comparison of inertia, contact detection, bending and friction. It does not isolate the contribution of any one change. The solver is discrete, residual intersections remain and the samples do not establish that other species or the entire crown will perform as well. Timings omit the first 60 steps and exclude the audit. Large scheduling spikes occurred during the Node run. The linked raw data includes the maxima.

[WebGL 2 measurement](branch-1080.json) on the M5 Pro used a 1920 × 1080 offscreen WebKit buffer for 1,800 fixed steps on the entire branch. The detailed solver took 6 ms median, 7 ms p95. End-to-end time including the baseline, wood, drawing and synchronous GPU readback was 28 ms median, 49 ms p95. Only 224 frames fit in 16.67 ms. A [short control run](branch-today-control.json) with the original full-tree camera under the same session conditions also showed large readback times. The historical measurements below were made earlier.

An additional [WebGL fence test](branch-throughput.json) kept at most two frames in flight. It completed 1,348 frames in 30.036 seconds, or 44.9 fps, at 1920 × 1080. This is offscreen throughput. The [hidden window](branch-live.json) did not deliver animation frame callbacks, and an [earlier timer-based attempt](branch-fences.json) was throttled to long intervals. Neither establishes an on-screen refresh rate. The solver should stay local to the close-up branch.

The [comparison film](branch-film.json) is a separate, fixed-step capture at 3840 × 2160 with 600 distinct frames and ten seconds of stereo sound. Local file `dist/Living-Forest-Contacts-4K.mp4`. [WebKit replay of the two blades](branch-pair.json) found an intersection in 600 of 600 steps on the left and zero on the right. The two blades are number 13,805 and the original close-up blade 13,808. All 513 blades participate in the calculation, even in this isolated view. The film's playback rate does not measure interactive performance.

[52 tests](branch-tests.txt) include deterministic contacts, zero friction, whole-tree identifiers, masks and working links between the two solutions. The [900-frame reference run](branch-reference.json) still matched the full tree's transforms, original camera and per-leaf buffers. The orientation source now takes an optional whole-tree index for an isolated branch. The [private package](branch-package.json) was installed and type-checked in an empty project. The [minimal scene](branch-minimal.json) also rendered a full tree at 3840 × 2160. [View controls and disposal](branch-controls.json) verified the pair, edge view, comparison, gust, and release of all four geometries and six textures.

The two-stage contact search and bending response draw on [Wong, section 3.4](https://research-repository.uwa.edu.au/files/3225807/Wong_Jason_C_2008.pdf#page=96). The contact and friction work also draws on [Bridson et al.](https://graphics.stanford.edu/papers/cloth-sig02/). This implementation uses a small number of deformation coordinates and has no continuous intersection guarantee.

### Reproduce the branch study

Use the WebKit host and local base URL described below. The two physics models use the same clock, including pulse launches. The study is synchronous.

```sh
node tools/branch-study.mjs 1800 572 .42 6
node tools/run.mjs "$base" bench branch-1080 'branch&width=1920&frames=1800'
node tools/run.mjs "$base" live branch-throughput 'branch&width=1920&fence'
node tools/run.mjs "$base" verify branch-pair 'branch&width=1920&pairAudit'
node tools/run.mjs "$base" verify branch-controls 'branch&width=1920'
node tools/sound.mjs --wind
node tools/run.mjs "$base" film Living-Forest-Contacts-4K 'branch&width=3840&compare'
node tools/film-audit.mjs dist/Living-Forest-Contacts-4K.mp4 --branch
```

## One fully articulated maple · 1.3.0

Measured on 12 December 2026. Apple M5 Pro, 18 CPU cores, 20 GPU cores, 48 GB unified memory, macOS 26.7.3, offscreen WKWebView, Three.js r171 and WebGL 2. The demo submits one whole tree at every point on the flight, including when the camera only sees a few leaves.

| Flight, 1,800 frames | Buffer | Visible trees | Segments | Leaves | Median | p95 | Max | Within 16.67 ms |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| [Full HD](gusts-1080.json) | 1920 × 1080 | 1 | 6,088 | 42,438 | 9 ms | 13 ms | 16 ms | 1,800 / 1,800 |
| [UHD](gusts-4k.json) | 3840 × 2160 | 1 | 6,088 | 42,438 | 10 ms | 13 ms | 17 ms | 1,798 / 1,800 |

Each run uses 30 warm-up frames and the same 30-second camera path in 1/60 s increments. Timing includes the simulation, contact interpolation, camera, shadows, full tree and synchronous pixel readback. The leaf worker runs concurrently. Both views render straight to the canvas. At 4K the median simulation, leaf update and render times were 1, 2 and 6 ms respectively. The WebKit timer is quantized to about 1 ms. These are offscreen timings. Display synchronization, browser compositing and actual monitor refresh can affect perceived fluidity.

### What moves

[Compare both films' inputs](gusts-angles.json) on seed 19 after 138 settling steps. The [replay script](../tools/wind-study.mjs) advances exactly 900 frames at 30 fps. It samples 99 distal twig tips, the top of the trunk and 324 blade hinges and twists. Each number below is the median absolute change over all overlapping half-second windows. Positions are in world space and exclude camera motion.

| Motion in 0.5 seconds | Previous film | Eleven gusts |
| --- | ---: | ---: |
| Twig tip displacement | 4.47 cm | 16.27 cm |
| Stem top displacement | 1.82 cm | 6.77 cm |
| Hinge rotation after contacts | 2.83° | 3.34° |
| Aerodynamic twist | 2.06° | 2.44° |

Median incident speed rose from 10.43 to 13.16 m/s. The strongest pulse reached 31.99 m/s. This is a deliberately strong wind study. The solver limits joint rotation and does not model breakage. The film also increases how often it solves contacts, so both the loading and the collision schedule can affect hinge values.

### Fidelity

The [reference comparison](gusts-reference.json) uses a separate local copy of Living Trees from Cinq Mondes. It checks 1,800 physics steps and 900 output frames with identical seeds, settling, wind and gusts. Every span endpoint, orientation, angular velocity and stress matched. All blade layout attributes and the Float32 hinge and twist buffers matched byte for byte. The comparison also verifies the original 24-second camera function. The new cut eases into the first wide gust, drops beneath the fork and slows at the end. [Tests](../tests/gusts.test.js) check the loop join, clearance, perforations and playback at different display rates.

The test uses the original film's deterministic contact sampling cadence. During live interaction worker scheduling varies. Two real-time recordings need not receive the same contact packet on the same display frame. Surface collisions remain approximate and crowded leaves can cross.

### GPU experiment

The [WebGPU probe](maple-gpu.json) compares just the per-leaf wind orientation kernel over 80 frames after eight warm-ups. It includes uploading the dynamic poses and reading the outputs back into host memory for the WebGL renderer. The original JavaScript took 4 ms median, 4 ms p95. The WGSL kernel with transfers took 1 ms median, 2 ms p95. Float32 arithmetic changed 6,781,461 of 6,790,080 output components. The largest absolute angular difference was 0.0001642 rad (0.0094°). The production path keeps the exact JavaScript equations and WebGL 2 instanced blades. The experiment does not time an end-to-end WebGPU renderer.

### Checks

- [48 automated tests](gusts-tests.txt) cover the original 31 tests and 17 tests of flight, planting, masks, growth, wind and the population API.
- [Interactive checks](gusts-check.json) verify that the camera flight and leaf inspection each draw directly in a single pass to a 3840 × 2160 canvas on a 1920 × 1080 display at 2× density. They cover the camera hold and takeover, real worker responses, leaf detail, contact pair, wireframe, gusts and disposal. Seeking through years 100, 42 and 100 yielded 42,438, 1,223 and 42,438 active leaves. With the clock paused, branch endpoints, hinge buffers and twist buffers returned exactly. [Original studio](gusts-studio.json) exercises the original page and all four species in WebGL 2 at 4K.
- [Growth on a slope](gusts-roots.json) samples all 43 collar vertices including the closed seam at six settings, on a nonlinear four-tile junction translated in XYZ. Maximum vertical error was below 0.000001 m. Geometry and texture counters returned to the host baseline after two disposals per tree.
- [Private package 1.3.0](gusts-package.json) installed into an empty project. The strict TypeScript consumer compiled and the [independent example](gusts-minimal.json) ran in WebKit with a full maple on its own terrain. The example imports the installed package.
- [Film audit](gusts-film.json) confirms a 30 s 3840 × 2160 H.264 movie at 30 fps with 900 distinct decoded frames and synthesized stereo wind. Each image gets a fresh synchronous contact solve for all 42,438 blades. The audio follows the same pulse times. See the [first frame](gusts-leaf.jpg) and the [fork at 11.4 seconds](gusts-fork.jpg). All 900 frames were rendered at this resolution. The encoder keeps the source dimensions. There is no vignette, depth filter or temporal blending.

### Reproduction

Serve the root over local HTTP and compile the WebKit host as shown below. Use the actual path to an independent copy of the original Trees folder for the reference check.

```sh
npm test
node tools/check-package.mjs --offline --local-example
node tools/compare-tree.mjs "$HOME/Desktop/Cinq-Mondes-2026-12-11/Trees" 900
mkdir -p /private/tmp/forest-qa dist
swiftc tools/WebKit.swift -o /private/tmp/forest-qa/Runner
base=http://127.0.0.1:8072/
node tools/run.mjs "$base" verify gusts-check 'tree&flight'
node tools/run.mjs "$base" bench gusts-1080 'tree&flight&frames=1800&width=1920'
node tools/run.mjs "$base" bench gusts-4k 'tree&flight&frames=1800'
node tools/run.mjs "$base" gpu maple-gpu 'tree&flight'
node tools/run.mjs "$base" studio gusts-roots
node tools/run.mjs "$base" legacy gusts-studio
node tools/run.mjs "${base}examples/minimal/" minimal gusts-minimal
node tools/wind-study.mjs
node tools/sound.mjs --wind
node tools/run.mjs "$base" film Living-Forest-Gusts-4K 'tree&fps=30&audio'
node tools/film-audit.mjs dist/Living-Forest-Gusts-4K.mp4 --uhd --wind
```

Choose a fresh output name when a film already exists. The encoder will preserve the existing file. Omit `--offline` on a machine without cached dependencies. The material below documents a separate experiment using clustered foliage at [population.html](../population.html). None of the population timings represent full Living Trees simulations.

## Archived population performance

MacBook Pro, Apple M5 Pro, 18 CPU cores, 20 GPU cores and 48 GB unified memory. macOS 26.7.3, WKWebView, WebGL 2.0 and Three.js r171. The graphics API reports Apple GPU. Each test checked a **1920 × 1080 drawing buffer** on both passes, independent of display scaling. No dynamic resolution was used.

| Planted / raw data | Visible median | Visible max | Near max | Median | p95 | Slowest | ≤ 16.67 ms |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| [100](stand-100.json) | 34 | 47 | 2 | 4 ms | 6 ms | 9 ms | 100.0% |
| [1,000](stand-1000.json) | 327 | 452 | 3 | 4 ms | 7 ms | 58 ms | 98.2% |
| [10,000](stand-10000.json) | 3,209 | 4,230 | 29 | 7 ms | 10 ms | 32 ms | 99.9% |

For each population the harness warms up with 36 frames, then traverses the full 30-second route in 1,800 equal steps with the same seed, stream, terrain, observation branch and travelling gust. The test runs one population at a time. The time per frame extends from camera and simulation update to a one-pixel synchronous readback from the rendered canvas. It includes cell tests, wind, buffer uploads, the full valley, the lens pass and GPU completion. It excludes idle time, monitor presentation and video encoding. WKWebView rounds the timer to approximately 1 ms. Quantiles use nearest ranks.

Visible means unique trees submitted after the cell and tree frustum tests. A nearer tree or ridge can hide a submitted tree. The counts include all detail levels once. **60 Hz provides a 16.67 ms frame budget**. A frame-time measurement in an offscreen web view cannot establish sustained presentation in another browser or on another GPU.

### Why WebGL 2

In [the draw test](../tools/probe.html), the same camera, 10,000 copies of the same 20-triangle shape, normal shading and synchronous readback were rendered at 1080p. Each configuration ran five warm-up and 40 measured frames. Two instanced passes bracketing the separate meshes both took 1 ms at the median and 4 ms at p95. Individual meshes took 16 ms at the median and 19 ms at p95. The draw count fell from 10,000 to one.

The existing 6,088-span maple alone took 4.60 ms median and 6.33 ms p95 per Node step in a separate 30-step sample after 10 warm-ups. Living Forest uses instanced WebGL 2, shared morphology and local dynamics. The single-tree lab retains its original detailed solver. The comparison covers these local WebGL 2 approaches. These population measurements cover WebGL 2 on this machine only.

### Performance investigation

A shorter [early pass](baseline.json) missed the larger stalls. The [first 1,800-frame run](before-10000.json) hit 118 ms at p95. The [420-step diagnostic](profile.json) isolated spikes during the transfer of the canvas used for contact shadows. In that diagnostic 120 out of 122 frames with a changed root count and at least a millisecond of contact work spent over 45 ms submitting the scene. [An R8 texture with precomputed brushes](after.json) reduced the same diagnostic from 192 to 16 ms at p95. The [full R8 run](r8-10000.json) still had a 19 ms p95 and one 1,412 ms outlier. Its cause was not established.

In [a full trace](trace.json) the remaining waits were concentrated at GPU readback. [Front-to-back cell order and grass tiles](ordered.json) brought the instrumented p95 from 28 to 22 ms. [Lighter distant stems and fewer internal sprays](distant.json) brought it to 11 ms. These are successive engineering runs under varying system load. The table above uses the final build without the step profiler. To collect diagnostic columns add `&profile=1` to a benchmark query. Each row records frame index, root work, contact update, whole view update, renderer submission, readback time and cached root count. Root and contact work are subsets of view update.

## Ground contact

The three trees can be inspected with 1, 2 and 3 in [First Light](../forest.html). [The numerical audit](contact.json) uses the final Float32 root vertices and the rendered piecewise-planar terrain. It samples 42 perimeter directions, the below-grade skirt and both sides of every main and forked root strip, including twelve subintervals per edge. Negative clearance is inside the soil.

| Site | Relief around collar | Highest root lip relative to ground | Samples |
| --- | ---: | ---: | ---: |
| Bank, oak | 1.740 m | −25.5 mm | 5,502 |
| Hollow, maple | 0.362 m | −10.4 mm | 5,502 |
| Seam, birch | 0.413 m | −12.2 mm | 5,502 |

The maximum difference at the three sampled contact rings was below 0.001 mm. The birch straddles the tile boundary at X = −64 m. The placement audit checks 10,000 root envelopes against 839 rock circles. The closest conservative clearance is 0.176 m. The [WebGL test](cleanup.json) also checks that the oak's vertex positions survive distance changes and a complete unload and reload. These checks cover this stand and the tested meshes. Extremely sharp custom terrain may need finer tessellation.

![Bank](contact-1.jpg)

![Hollow](contact-2.jpg)

![Seam](contact-3.jpg)

## Integration checks

- [Node test output](tests.txt) covers all 31 previous tests and eight additional forest tests. [The source](../tests/forest.test.js) checks the rendered triangles, roots, rock clearances, slope normal, reproducible growth, shelter, wave travel, phase and recovery.
- The [packed tarball](package.json) installed in an empty directory with Three.js 0.171.0. TypeScript 5.9.3 compiled the client with strict checks. The [independent browser example](minimal.json) planted 80 trees, submitted 79 and completed with zero WebGL errors.
- [Control checks](controls.json) exercise picking, a gust, movement, the slider, all three ground cameras, hide, pause and replay. [Cleanup](cleanup.json) checked 0, 20, 43, 100, 15 and 100 years. After disposal the renderer reported zero geometries and textures. Year edits cost 31–69 ms in that run. Geometry, exposure and ground occlusion are recomputed during scrubbing.
- The legacy studio rendered 42,438 leaves in natural and wire modes on the default plane and with the optional terrain input. [The smoke test](../tools/studio.html) covers both shader variants.
- The MP4 is a direct canvas capture at fixed simulation times. The local stereo soundtrack is synthesised separately. [FFprobe and temporal checks](film.json) describe the earlier valley file.

## Reproduce locally

Run `npm install`, `npm test`, `npm run check:package` and `node tools/contact.mjs`. Serve the repository root over HTTP. Use `population.html?qa=bench&count=10000&frames=1800` to run the frame test in a browser and read the console. For the exact offscreen path on macOS, compile the small local WebKit host and run the following from the repository root. The film steps require FFmpeg and FFprobe.

```sh
mkdir -p /private/tmp/forest-qa dist
swiftc tools/WebKit.swift -o /private/tmp/forest-qa/Runner
base=http://127.0.0.1:8072/
/private/tmp/forest-qa/Runner "${base}tools/probe.html"
/private/tmp/forest-qa/Runner "${base}tools/studio.html"
for n in 100 1000 10000
do
  node tools/run.mjs "$base" bench "stand-$n" "count=$n&frames=1800"
done
node tools/run.mjs "$base" verify cleanup
node tools/run.mjs "$base" live controls
node tools/run.mjs "$base" roots ground 'times=0,1,2&angle=-0.8'
node tools/run.mjs "$base" film living-render 'fps=60'
node tools/sound.mjs
ffmpeg -n -i /private/tmp/forest-qa/living-render.mp4 -i /private/tmp/forest-qa/air.wav \
  -map 0:v:0 -map 1:a:0 -c:v copy -c:a aac -b:a 224k -movflags +faststart dist/Living-Forest.mp4
node tools/film-audit.mjs
```
