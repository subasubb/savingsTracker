;(function(global){
const palettes = [
    ["#2563eb", "#22c55e", "#f97316", "#8b5cf6", "#ef4444", "#14b8a6"],
    ["#0ea5e9", "#a855f7", "#f59e0b", "#10b981", "#6366f1", "#ec4899"],
];

function guessColorPalette(count) {
    if (count <= 0) {
        return {
            background: ["#2563eb55"],
            border: ["#2563eb"],
        };
    }
    const base = palettes[count % palettes.length];
    const colors = [];
    for (let i = 0; i < count; i += 1) {
        colors.push(base[i % base.length]);
    }
    return {
        background: colors.map((color) => `${color}55`),
        border: colors,
    };
}
global.GraphUtils = { guessColorPalette };
})(window);

