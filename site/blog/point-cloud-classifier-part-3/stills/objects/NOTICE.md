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
with the point viewer's opening view: three credit maps (a chair, a table and a cabinet), every point coloured by a
credit value computed by the author (how much the point's region adds to the
classifier's score for the object's own class), on the viewer's purple-to-orange scale; and eight
region-swap scenes built from the first chair and one scanned table, every point
coloured as a table point, a point switched to the chair, or background, four of
them with one region's points marked in a fourth colour; and
six class-pair pictures, three chairs and three tables, every point coloured by
where its features sit between the average chair and the average table. The
credit, the pairing, the orders, the switching and the class averages are the author's own
results, not part of the dataset. They are named by neutral ids only (`map-chair`, `map-table`, `map-cabinet`, `swap-a-0`,
`swap-a-11`, `swap-a-21`, `swap-a-32`, `swap-a-8-next`, `swap-a-9-last`,
`swap-b-1-next`, `swap-b-2-last`, `pair-chair-1` to
`pair-chair-3`, `pair-table-1` to `pair-table-3`), never by a place in the
dataset.
