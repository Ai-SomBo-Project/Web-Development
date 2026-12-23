// ============================================================
// 10. Inventory data | Define storage keys, product codes and units
// ============================================================

const STORAGE_KEY = "inventory_mgmt_computer_v1";

const PRODUCT_CODE = /^PR-\d{3}$/;

const UNITS = ["Pcs", "Set", "Unit"];

const TYPE_LABEL = {
    IN: ["Stock in", "good"],
    OUT: ["Stock out", "bad"],
    ADJUST: ["Adjustment", "warn"],
    SALE: ["Sale", "info"],
    PURCHASE: ["Purchase", "good"]
};

let inventoryData = null;

// ============================================================
// 11. Load | Read browser data or load the initial JSON file
// ============================================================

async function loadInventory() {
    let savedJson = null;
    try {
        savedJson = localStorage.getItem(STORAGE_KEY);
        if (!savedJson) {
            // Earlier installs also saved computer stock under the original key.
            const previous = JSON.parse(localStorage.getItem("inventory_mgmt_v4"));
            if (previous && isValidInventory(previous) && !isOldSample(previous.products)) {
                savedJson = JSON.stringify(previous);
                localStorage.setItem(STORAGE_KEY, savedJson);
            }
        }
        if (savedJson) {
            inventoryData = JSON.parse(savedJson);
        }
    } catch (error) {
        inventoryData = null;
    }

    if (!isValidInventory(inventoryData)) {
        inventoryData = await readInventoryFile();
        saveInventory();
    }
    try {
        if (!localStorage.getItem(STORAGE_KEY)) return;
        localStorage.removeItem("stockroom_active_store");
        for (const key of ["inventory_mgmt_v4", "stockroom_products"]) {
            const raw = localStorage.getItem(key);
            if (!raw) continue;
            const old = JSON.parse(raw);
            if (isOldSample(old.products || old) || raw === localStorage.getItem(STORAGE_KEY)) {
                localStorage.removeItem(key);
            }
        }
    } catch (error) {
        console.warn("Could not clean up previous stock data.", error);
    }
}

function isOldSample(products) {
    return Array.isArray(products) &&
        products.some(p => p.productId === "PR-004" && p.name === "Notebook A5") &&
        products.some(p => p.productId === "PR-007" && p.name === "Bottled Water 500 ml");
}

async function readInventoryFile() {
    const response = await fetch("./inventory.json", { cache: "no-store" });
    if (!response.ok) throw new Error("Inventory HTTP " + response.status);
    const data = await response.json();
    if (!isValidInventory(data)) throw new Error("Invalid inventory data");
    return data;
}

// ============================================================
// 12. Validate | Check invoice and inventory records
// ============================================================

function isValidSavedInvoice(invoice) {
    if (!invoice) {
        return false;
    }
    if (typeof invoice.ref !== "string") {
        return false;
    }
    if (!Number.isSafeInteger(invoice.id)) {
        return false;
    }
    if (!Array.isArray(invoice.lines)) {
        return false;
    }
    if (typeof invoice.total !== "number") {
        return false;
    }

    for (let i = 0; i < invoice.lines.length; i++) {
        const line = invoice.lines[i];
        if (!line) {
            return false;
        }
        if (!PRODUCT_CODE.test(line.productId)) {
            return false;
        }
        if (!Number.isSafeInteger(line.qty) || line.qty <= 0) {
            return false;
        }
        if (!Number.isFinite(line.price)) {
            return false;
        }
    }
    return true;
}

function isValidInventory(data) {
    if (!data || !data.settings) {
        return false;
    }

    const currencies = ["$", "៛", "฿", "€"];
    if (!currencies.includes(data.settings.currency)) {
        return false;
    }

    if (!Array.isArray(data.products) || !Array.isArray(data.movements) || !Array.isArray(data.sales) || !Array.isArray(data.purchases)) {
        return false;
    }

    const usedCodes = [];
    for (let i = 0; i < data.products.length; i++) {
        const product = data.products[i];
        if (!product || typeof product.productId !== "string") {
            return false;
        }
        if (!PRODUCT_CODE.test(product.productId)) {
            return false;
        }
        if (usedCodes.includes(product.productId)) {
            return false;
        }
        usedCodes.push(product.productId);

        if (typeof product.name !== "string" || product.name.trim() === "") {
            return false;
        }
        if (!Number.isFinite(product.price) || product.price < 0) {
            return false;
        }
        if (!Number.isSafeInteger(product.quantity) || product.quantity < 0) {
            return false;
        }
        if (!Number.isSafeInteger(product.minStock) || product.minStock < 0) {
            return false;
        }
    }

    for (let i = 0; i < data.movements.length; i++) {
        const movement = data.movements[i];
        if (!movement || !TYPE_LABEL[movement.type]) {
            return false;
        }
        if (!Number.isSafeInteger(movement.before) || !Number.isSafeInteger(movement.after) || !Number.isSafeInteger(movement.change)) {
            return false;
        }
    }

    for (let i = 0; i < data.sales.length; i++) {
        if (!isValidSavedInvoice(data.sales[i])) {
            return false;
        }
    }

    for (let i = 0; i < data.purchases.length; i++) {
        if (!isValidSavedInvoice(data.purchases[i])) {
            return false;
        }
    }

    return true;
}

// ============================================================
// 13. Save | Save inventory as JSON in browser storage
// ============================================================

function saveInventory() {
    try {
        const jsonString = JSON.stringify(inventoryData);
        localStorage.setItem(STORAGE_KEY, jsonString);
    } catch (error) {
        alert("Unable to save in this browser. Export JSON before closing.");
    }
}
