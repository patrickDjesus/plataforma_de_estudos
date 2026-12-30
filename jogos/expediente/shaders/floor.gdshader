shader_type spatial;
// Piso procedural: 0 = tábuas de madeira, 1 = porcelanato, 2 = carpete em placas
uniform int kind = 0;
uniform vec3 base_color : source_color = vec3(0.55, 0.38, 0.24);
uniform vec3 alt_color : source_color = vec3(0.45, 0.30, 0.18);
uniform float tile = 0.6;
varying vec3 wp;

float h21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n2(vec2 p) {
	vec2 i = floor(p), f = fract(p);
	vec2 u = f * f * (3.0 - 2.0 * f);
	return mix(mix(h21(i), h21(i + vec2(1, 0)), u.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), u.x), u.y);
}
float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { v += a * n2(p); p *= 2.03; a *= 0.5; } return v; }

void vertex() { wp = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz; }

void fragment() {
	vec2 p = wp.xz;
	vec3 col;
	float rough = 0.6;
	float edge = 1.0;
	if (kind == 0) {
		float pw = 0.18;
		float row = floor(p.x / pw);
		float off = h21(vec2(row, 3.0)) * 2.0;
		float pl = 1.2;
		float seg = floor((p.y + off) / pl);
		vec2 id = vec2(row, seg);
		float r = h21(id);
		float grain = fbm(vec2(p.x * 30.0, (p.y + off) * 1.6) + id * 7.0);
		float rings = sin((p.x * 60.0 + grain * 6.0) + r * 20.0) * 0.5 + 0.5;
		col = mix(alt_color, base_color, 0.35 + 0.65 * r);
		col *= 0.82 + 0.25 * grain + 0.06 * rings;
		float fx = fract(p.x / pw), fy = fract((p.y + off) / pl);
		edge = smoothstep(0.0, 0.025, fx) * smoothstep(1.0, 0.975, fx) * smoothstep(0.0, 0.006, fy) * smoothstep(1.0, 0.994, fy);
		rough = 0.42 + 0.2 * grain;
	} else if (kind == 1) {
		vec2 id = floor(p / tile);
		vec2 f = fract(p / tile);
		float r = h21(id);
		float marble = fbm(p * 3.0 + id) * 0.6 + fbm(p * 11.0) * 0.4;
		col = mix(base_color, alt_color, marble * 0.5 + r * 0.15);
		edge = smoothstep(0.0, 0.012, f.x) * smoothstep(1.0, 0.988, f.x) * smoothstep(0.0, 0.012, f.y) * smoothstep(1.0, 0.988, f.y);
		rough = 0.18 + marble * 0.2;
	} else {
		vec2 id = floor(p / tile);
		vec2 f = fract(p / tile);
		float r = h21(id);
		bool turn = mod(id.x + id.y, 2.0) > 0.5;
		vec2 q = turn ? p.yx : p;
		float stripes = sin(q.x * 260.0 + fbm(q * 40.0) * 3.0) * 0.5 + 0.5;
		float fuzz = fbm(p * 90.0);
		col = mix(base_color, alt_color, 0.25 * r + 0.25 * stripes) * (0.85 + 0.3 * fuzz);
		edge = 0.92 + 0.08 * smoothstep(0.0, 0.01, f.x) * smoothstep(1.0, 0.99, f.x) * smoothstep(0.0, 0.01, f.y) * smoothstep(1.0, 0.99, f.y);
		rough = 1.0;
	}
	col *= mix(0.45, 1.0, edge);
	ALBEDO = col;
	ROUGHNESS = rough;
	SPECULAR = kind == 2 ? 0.1 : 0.5;
}
