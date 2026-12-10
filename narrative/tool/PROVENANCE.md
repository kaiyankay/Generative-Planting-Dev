# tool/ · what is copied from the product

`forms.js` is an unchanged copy of `src/mixui/forms.js` at product commit `6cab752`
(tag `lock/round02b-product`, the accepted product behind `/preview/pi-final-implementation/`).

It is copied, not imported, so that the narrative folder can be served and published alone. The narrative uses:

- `glyph()` for every plant drawn on pages 01, 02, 03 and 05 (the Tool's six forms: Tree, Shrub, Grass, Groundcover, Perennial, Fern)
- `sceneModel()` and `section()` for the Original and Trial sections of the mix on page 04

To take a newer version of the product file:

```bash
sh narrative/tools/sync_tool.sh
```

The script copies the file and prints the difference in exported names. Nothing in the product is ever written.
