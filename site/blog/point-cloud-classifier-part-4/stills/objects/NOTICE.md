# ScanObjectNN renders: not covered by this repository's terms

Every picture in this folder is a render of a scanned object from the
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

The renders are drawn by code from the points of each object, stood upright,
with the point viewer's opening view: two chairs, every point coloured by a
credit value computed by the author (how much the point's region adds to the
classifier's chair score), on the viewer's blue-to-orange scale. The credit is
the author's own result, not part of the dataset. They are named by neutral ids
only (`map-1`, `map-2`), never by a place in the dataset.
