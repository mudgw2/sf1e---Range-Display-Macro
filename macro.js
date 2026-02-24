// --- CONFIGURATION ---
const cleanupSeconds = 12; 
const maxIncrements = 5; 
const incrementDistance = item.system.range?.value || 30; 
const colors = ["#00FF00", "#FFFF00", "#FF9900", "#FF6600", "#FF0000"]; 
const targetAlpha = 0.1; // Currently testing at 10%

// --- 1. CLEANUP ---
const existingTemplates = canvas.scene.templates.filter(t => t.getFlag("world", "isRangeRing"));
if (existingTemplates.length > 0) {
    await canvas.scene.deleteEmbeddedDocuments("MeasuredTemplate", existingTemplates.map(t => t.id));
}

// --- 2. DATA PREP (REVERSED) ---
const templateData = [];
for (let i = maxIncrements; i >= 1; i--) {
    const currentColor = colors[i-1];
    templateData.push({
        t: "circle",
        user: game.user.id,
        distance: incrementDistance * i,
        direction: 0,
        x: token.center.x,
        y: token.center.y,
        fillColor: currentColor, 
        fillAlpha: targetAlpha, 
        borderColor: currentColor,
        borderWidth: 2,
        flags: { 
            world: { isRangeRing: true }, 
            sfrpg: { gridShape: "circle" } 
        }
    });
}

// --- 3. CREATE & V13 MESH OVERRIDE ---
const createdTemplates = await canvas.scene.createEmbeddedDocuments("MeasuredTemplate", templateData);

for (let tDoc of createdTemplates) {
    const template = canvas.templates.get(tDoc.id);
    if (!template) continue;

    // v13 Method: Override highlightGrid to use the Color and Alpha from the Doc
    template.highlightGrid = function() {
        const hl = canvas.grid.getHighlightLayer(`Template.${this.id}`);
        if (!hl) return;
        hl.clear();

        const fColor = Color.from(this.document.fillColor);
        const fAlpha = this.document.fillAlpha; // Explicitly pull 0.1 or 0.01
        
        // Get the grid positions
        const positions = this.getGridHighlightPositions();
        
        // Draw using the v13 interface grid method
        for (let pt of positions) {
            canvas.grid.highlightPosition(hl, {
                x: pt.x,
                y: pt.y,
                color: fColor,
                alpha: fAlpha // This forces the engine to use our specific alpha
            });
        }
    };

    // Force a re-draw to apply our custom highlight logic
    template.draw().then(t => t.highlightGrid());
}

// --- 4. ATTACK ---
if (typeof item.original === 'function') {
    item.original(); 
} else {
    await item.rollAttack();
}

// --- 5. CLEANUP ---
setTimeout(async () => {
    const ids = createdTemplates.map(t => t.id);
    if (ids.length > 0) {
        await canvas.scene.deleteEmbeddedDocuments("MeasuredTemplate", ids);
    }
}, cleanupSeconds * 1000);
