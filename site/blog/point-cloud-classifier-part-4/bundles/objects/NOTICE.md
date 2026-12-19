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

The folder holds two chairs. Each bundle holds 2,048 quantised points of one
object, in the format of the blog's point-cloud viewer (`site/assets/js/pc-view/`),
with two values per point: whether the point is on the object or on the
surroundings the scanner caught, and a credit value computed by the author: how
much the point's region of the scan adds to the classifier's chair score. The
credit is the author's own result, not part of the dataset. Each bundle is the
same object as the still picture of the same name in `../../stills/objects/`.
They are named by neutral ids only (`map-1`, `map-2`), never by a place in the
dataset.
