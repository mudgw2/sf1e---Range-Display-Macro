// --- CONFIGURATION ---
const cleanupSeconds = 12; 
const maxIncrements = 5; 
const incrementDistance = item.system.range?.value || 30; 
const colors = ["#00FF00", "#FFFF00", "#FF9900", "#FF6600", "#FF0000"]; 
const hardAlpha = 0.01; // This will now be forced at the engine level

// --- 1. EMERGENCY CLEAR ---
const existingTemplates = canvas.scene.templates.filter(t => t.flags?.isRangeRing);
if (existingTemplates.length > 0) {
    await canvas.scene.deleteEmbeddedDocuments("MeasuredTemplate", existingTemplates.map(t => t.id));
}

// --- 2. PREPARE TEMPLATE DATA ---
const templateData = [];
for (let i = 1; i <= maxIncrements; i++) {
    const dist = incrementDistance * i;
    const penalty = (i - 1) * -2;
    const labelText = i === 1 ? `Optimal (${dist}ft)` : `${dist}ft (Attack Penalty: ${penalty})`;
    
    templateData.push({
        t: "circle",
        user: game.user.id,
        distance: dist,
        direction: 0,
        x: token.center.x,
        y: token.center.y,
        fillAlpha: 0, 
        borderColor: colors[i-1],
        borderWidth: 3,
        text: labelText,
        flags: { isRangeRing: true, "sfrpg": { "gridShape": "circle" } }
    });
}

// --- 3. CREATE & ENGINE-LEVEL OVERRIDE ---
const createdTemplates = await canvas.scene.createEmbeddedDocuments("MeasuredTemplate", templateData);

for (let tDoc of createdTemplates) {
    const template = canvas.templates.get(tDoc.id);
    if (template) {
        // We override the highlight function to talk directly to PIXI
        template.highlightGrid = function() {
            const grid = canvas.grid;
            const layer = grid.getHighlightLayer(`Template.${this.id}`);
            if (!layer) return;
            layer.clear();
            
            const spaces = this.getGridHighlightPositions();
            const fillColor = Color.from(this.document.borderColor);
            
            // PIXI direct drawing bypasses system "visibility" minimums
            layer.beginFill(fillColor, hardAlpha);
            for (let s of spaces) {
                // Draw a rectangle for each grid square
                layer.drawRect(s.x, s.y, grid.size, grid.size);
            }
            layer.endFill();
        };
        
        // Force the engine to recognize the change
        template.draw();
    }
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
    const stillExists = ids.filter(id => canvas.scene.templates.has(id));
    if (stillExists.length > 0) {
        await canvas.scene.deleteEmbeddedDocuments("MeasuredTemplate", stillExists);
    }
}, cleanupSeconds * 1000);
