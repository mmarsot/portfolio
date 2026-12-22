# ScanObjectNN point bundles: not covered by this repository's terms

Every `.pcv` file in this folder holds the points of one scanned object from the
ScanObjectNN dataset: M. A. Uy, Q.-H. Pham, B.-S. Hua, D. T. Nguyen and
S.-K. Yeung, [Revisiting Point Cloud Classification: A New Benchmark Dataset and
Classification Model on Real-World Data](https://arxiv.org/abs/1908.04616),
ICCV 2019. These files are derived from that dataset and remain subject to its
terms of use. No licence of this repository covers them.

ScanObjectNN names no licence. Its "ScanObjectNN Terms of Use", the agreement
form linked from [the dataset's page](https://hkust-vgd.github.io/scanobjectnn/),
read in part:

> Researcher shall use the Dataset only for non-commercial research and
> educational purposes.

> Researcher may provide research associates and colleagues with access to the
> Dataset provided that they first agree to be bound by these terms and
> conditions.

The form also asks users to agree to the terms of use of SceneNN and ScanNet,
which ScanObjectNN is built on. To use the scans themselves, fill in the
agreement form from the dataset's page.

The folder holds three credit maps (a chair, a table and a cabinet), six region-swap scenes and 45 class-pair objects
(three test objects of each of the dataset's 15 classes). Each bundle holds 2,048
quantised points, in the format of the blog's point-cloud viewer
(`site/assets/js/pc-view/`). Each credit-map bundle holds one object, with two values
per point: whether the point is on the object or on the background the scanner
caught, and a credit value computed by the author: how much the point's region of
the scan adds to the classifier's score for the object's own class. Each credit is an average over starting scans of the 14 other classes; those scans are not in this folder. The table and the cabinet of the credit maps are the same scans as `pair-table-1` and `pair-cabinet-1`. Each region-swap bundle is built
from the first chair and one scanned table of the dataset: every point sits at a
point of the table or at its paired point of the chair, with one value per point:
table point, point switched to the chair, or background. The credit, the pairing
and the switching are the author's own results, not part of the dataset. Each
bundle is the same object as the still picture of the same name in
`../../stills/objects/`. They are named by neutral ids only (`map-chair`, `map-table`, `map-cabinet`,
`swap-real-0` to `swap-real-3`, `order-real-a`, `order-real-b`, and
`pair-<class>-1` to `pair-<class>-3`), never by a place in the dataset. Each
class-pair bundle holds one object, with whether each point is on the object or
on the background, and 14 values per point computed by the author: for each other
class, where the point's features sit between the average of the object's class
and the average of that class. `class-pairs.json` lists the class-pair bundles
with their class, size and mean values; it holds no point.
