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

Each bundle holds 2,048 quantised points of one object, in the format of the
blog's point-cloud viewer (`site/assets/js/pc-view/`); it is the same object as
the render of the same name in `site/assets/img/blog/scanobjectnn-renders/`.
They are named by neutral ids only (`edge-1`, `edge-1-same`, `edge-1-other` and
so on), never by a place in the dataset.
