class_name Px
## Fontes de pixel e utilidades do mundo em pixel.

const FS: int = 8
static var _f: FontFile
static var _fb: FontFile


static func font() -> FontFile:
	if _f == null:
		_f = load("res://fonts/Silkscreen-Regular.ttf")
		_f.antialiasing = TextServer.FONT_ANTIALIASING_NONE
		_f.hinting = TextServer.HINTING_NONE
		_f.subpixel_positioning = TextServer.SUBPIXEL_POSITIONING_DISABLED
	return _f


static func bold() -> FontFile:
	if _fb == null:
		_fb = load("res://fonts/Silkscreen-Bold.ttf")
		_fb.antialiasing = TextServer.FONT_ANTIALIASING_NONE
		_fb.hinting = TextServer.HINTING_NONE
		_fb.subpixel_positioning = TextServer.SUBPIXEL_POSITIONING_DISABLED
	return _fb


static func text_w(s: String, size: int = FS, b: bool = false) -> float:
	return (bold() if b else font()).get_string_size(s, HORIZONTAL_ALIGNMENT_LEFT, -1, size).x
