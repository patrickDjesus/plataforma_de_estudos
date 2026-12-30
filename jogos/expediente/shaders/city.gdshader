shader_type spatial;
// Prédio com janelas: algumas acesas (mais à tarde/noite)
uniform vec3 wall : source_color = vec3(0.55, 0.6, 0.66);
uniform float lit = 0.15;
uniform float glassiness = 0.6;
varying vec3 wp;
varying vec3 wn;
float h21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void vertex() { wp = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz; wn = normalize((MODEL_MATRIX * vec4(NORMAL, 0.0)).xyz); }
void fragment() {
	vec2 uv = abs(wn.x) > 0.5 ? wp.zy : wp.xy;
	if (abs(wn.y) > 0.5) { ALBEDO = wall * 0.6; ROUGHNESS = 0.9; }
	else {
		vec2 cell = vec2(1.6, 1.7);
		vec2 id = floor(uv / cell);
		vec2 f = fract(uv / cell);
		float win = step(0.14, f.x) * step(f.x, 0.86) * step(0.22, f.y) * step(f.y, 0.86);
		float r = h21(id + floor(wp.xz * 0.1));
		vec3 glass = mix(vec3(0.16, 0.22, 0.3), vec3(0.45, 0.6, 0.72), glassiness * (0.4 + 0.6 * r));
		float on = step(1.0 - lit, h21(id * 1.7 + 3.1));
		ALBEDO = mix(wall * (0.85 + 0.15 * r), glass, win);
		EMISSION = win * on * vec3(1.0, 0.78, 0.45) * 1.6;
		ROUGHNESS = mix(0.9, 0.15, win);
		METALLIC = win * 0.3;
	}
}
