# CALORIES GRAM — DLabel feature-parity development plan

This project is an independent Android label-design app. The goal is to reproduce the breadth of user-facing workflows the owner relies on in DLabel, while using original implementation and original assets (not copying DLabel source code, proprietary artwork, or protected assets).

## Preserve existing working behavior
- Native Android application (not a website)
- Bluetooth Classic printer discovery, pairing, connection and disconnect
- TSPL label output and print quantity up to 1,000
- 50 × 40 mm default label and editable dimensions
- Saved sticker persistence and reopen/edit workflow
- Print history and density/speed/gap settings

## Feature-parity checklist

### App shell and file library
- [x] CALORIES GRAM display name
- [x] Launcher icon path configured
- [ ] DLabel-inspired navigation and file-library layout
- [ ] Saved stickers shown directly as individual files; no folders
- [ ] Search, sort, rename, duplicate, delete and share/export
- [ ] Templates and recent files

### Design editor
- [x] Live label preview and draggable elements
- [x] Select, move, lock, duplicate and delete custom elements
- [x] Text, basic font styles and incremental size controls
- [x] Horizontal and vertical lines
- [x] Food emoji picker
- [ ] Image import from Android gallery
- [ ] Rich text editing, text alignment and line spacing
- [ ] Object layers/order, multi-select and precise alignment
- [ ] Resize handles and proportional scaling for all element types
- [ ] Undo/redo and autosave/recovery
- [ ] Shapes, borders, backgrounds and reusable assets

### Codes, data and templates
- [x] TSPL barcode and QR command generation
- [ ] Camera barcode scanning
- [ ] Editable tables
- [ ] Excel/CSV import and data-driven batch labels
- [ ] More built-in templates and custom template management

### Printing
- [x] Bluetooth Classic device list and connection
- [x] TSPL command generation
- [x] Label width, height, gap, speed and density settings
- [ ] Print preview validation against physical dimensions
- [ ] Printer calibration, feed/test print and connection recovery
- [ ] Verify image/shape/text output and long-name wrapping on the target 50 × 40 mm stock

## Release gates
1. Complete editor and library interactions without regressions to saved designs.
2. Build a debug APK successfully from the development branch.
3. Test on the owner's Android 12 phone and the Thermal Printer over Bluetooth.
4. Verify real print alignment, density, speed, quantity and repeated consecutive labels.
5. Only then prepare a release APK.

A checked item means the current repository already contains that capability; it does not imply DLabel-level parity or that the feature has passed a fresh device test.
