# Growing the silhouette of red maple 19

Follow the bottom branch from the stem to a twig. The diameter falls as the branch gives rise to smaller shoots, the grain turns at the fork, and buds sit on opposing sides of the tip. These are different scales of the same structure. In the repository, open `forest.html?flight=branches`. Press **B** to hide the leaves, **M** for clay and **Space** to hold the camera while the tree continues to move. The matched pictures are in `evidence/branches.html`.

## What informed the shapes

### Where does a shoot grow?

[Pałubicki et al., *Self-organizing tree models for image synthesis*, 2009](https://wp.faculty.wmi.amu.edu.pl/Self.html) showed how competing buds, access to light and differences in growth vigour can generate contrasting tree architectures. Their paper describes a generative algorithm. Here the original mechanical tree supplies the branches, attachment points and leaf identities. A smaller growth calculation fills in their shape and the short shoots around them.

In [axis-growth.js](forest/axis-growth.js) each leafy segment deposits its count into a 42 cm grid in the undeformed crown. From each shoot tip and candidate opposite shoot, nine rays sample six distances across the upper hemisphere. Attenuating each ray by the leaf counts in its path gives an openness estimate and a direction towards clearer sky. A bright, weakly contested site has a greater chance of extending into a forked short shoot. An occluded site can keep a bud or leave the branch bare. The rays, grid spacing and attenuation are design parameters.

A reverse pass accumulates leaf counts and their first spatial moments. The horizontal distance to the centre of the supported leaves, divided by a characteristic branch length, gives a dimensionless lever estimate. A long arm carrying foliage out to one side bows down near the trunk and turns back towards its first live fork. A shorter arm carrying its leaves closer to the trunk bows less. The model uses the same leaf counts in summer, in bare inspection mode and during a rewind. It never bakes a momentary wind pose into the shape.

### How does wood accumulate at a fork?

[The 2023 study of branch unions in beech and sycamore maple](https://www.mdpi.com/1999-4907/14/5/1041) reports differences in cross-sectional shape and local thickening near the union. [A finite-element study of branch attachment](https://www.mdpi.com/2223-7747/12/23/4060) separates the collar, bark ridge, shape of the crotch and lower thickening. These give useful landmarks for sculpting. Neither paper measures this particular red maple.

The [trunk](forest/stem.js) and [daughter branch](forest/limbs.js) use the same departure tangent. At each lateral fork a shoulder extends down the parent, a narrower ridge rises above the opening and the parent grain carries into the collar. The share of downstream leaves and the ratio of the radii influence the local swelling. Away from a fork, the radius tapers and the surface rolls into a slightly eccentric section. Retired buds leave irregular pits with raised rims.

[Work on reaction wood in poplar and pine](https://pmc.ncbi.nlm.nih.gov/articles/PMC429355/) found increased cambial growth on the upper side of tilted poplar stems. The maple has a small upper-side bias on inclined limbs. Its magnitude is artistic. The model does not compute cambial growth, growth rings, hormones or residual stress.

### What makes the tip read as maple?

[Bates College](https://www.bates.edu/canopy/species/red-maple/) describes opposite lateral buds. [Virginia Tech](https://dendro.cnre.vt.edu/DENDROLOGY/carddetail.cfm?ID=1) describes red twigs with small lenticels and blunter buds. [Native Plant Trust](https://gobotany.nativeplanttrust.org/species/acer/rubrum/) records overlapping scales on winter buds. Look at the last few centimetres in the **Bud** view of the comparison.

The renderer models a terminal bud and two flanking buds, plus smaller shoots on the opposite side of selected laterals. The buds have curved solid profiles. Their scale edges and the pale lenticels are surface detail. Maturity follows local radius and growth, shifting the younger tips towards reddish wood. The mature [CC0 bark reference](forest/assets/README.md) comes from a different, unidentified tree.

## How the geometry moves

- The seeded mechanical tree retains its 16 stem segments, 1,776 moving branch axes and original growth schedule. The original branching pattern remains an approximation. The new opposing buds and short shoots do not force every mature lateral into an opposite pair.
- A cubic curve with a local bow connects adjacent mechanical joints. The first two unbranched points on a scaffold can move off the original centreline. All active fork centres stay fixed. A transported frame carries 52, 19, 10 or 7 samples around the wood depending on branch order.
- A continuing leader shares its previous axis's final ring in position, normals and pose weights. The bridge accommodates different ring counts. Lateral collars overlap their parent surface. The complete tree is a render mesh with intersecting shells, unsuitable for direct solid printing.
- The shader interpolates the two actual joint poses, including parents stored far from their children. The visible and shadow passes use the same transformation. Only the buried end of a petiole follows the offset centreline. The blade, hinge, wind phase and collision state keep their original reference.
- Twig buds and short shoots move with their support. They have no extra degrees of freedom or collision bodies. The contact solver still sees the original mechanical wood radii. The growth slider reveals a seeded tree in stages. It cannot predict the form of a real tree after a given number of years.

For a host application, build one `treeView` per detailed tree. Await `view.ready` to include the one-time displacement and normal pass. Use `view.display({bare:true, clay:true})` to inspect geometry, then `view.display({})` to restore regular shading and leaves. The physics continues in both modes. All four detailed species use this construction. In the oak the first limbs sweep farther sideways. In the birch they rise towards the crown. The willow adds sag to the first branches and turns small shoots down. The bark grain and the placement of small lateral shoots vary with the species. The original seed, main joints and leaf solver remain shared with the studio. The distant population renderer retains its simpler meshes.

[English oak](forest.html?flight=branches&species=oak&lighting=studio) · [Silver birch](forest.html?flight=branches&species=birch&lighting=studio) · [Weeping willow](forest.html?flight=branches&species=willow&lighting=studio)
