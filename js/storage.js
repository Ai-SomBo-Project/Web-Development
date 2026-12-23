// ============================================================
// 10. Inventory data | Define storage keys, product codes and units
// ============================================================

const STORAGE_KEY = "inventory_mgmt_computer_v1";

//Regex 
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

// Startup 3 | Read browser data -> isValidInventory. If invalid, readInventoryFile -> saveInventory.
async function loadInventory() {
    // 1. Look for JSON under the current storage key.
    let savedJson = null;
    try {
        savedJson = localStorage.getItem(STORAGE_KEY);
        // 2. If missing or empty, try the previous key.
        if (!savedJson) {
            //JSON.parse = JSON stirng -> js object
            const previous = JSON.parse(localStorage.getItem("inventory_mgmt_v4"));
            // 2a. Copy valid inventory only if it is not the old sample.
            if (previous && isValidInventory(previous) && !isOldSample(previous.products)) {
                //JSON.stringify = js object -> JSON string
                savedJson = JSON.stringify(previous);
                localStorage.setItem(STORAGE_KEY, savedJson);
            }
        }
        // 3. Convert the saved JSON string into an inventory object.
        if (savedJson) {
            inventoryData = JSON.parse(savedJson);
        }
    } catch (error) {
        // 3a. If steps 1-3 fail, let step 4 load the file.
        inventoryData = null;
    }

    // 4. Check the inventory. Valid data skips straight to step 5.
    if (!isValidInventory(inventoryData)) {
        // 4a. Wait for inventory.json, then save the data in localStorage.
        inventoryData = await readInventoryFile();
        saveInventory();
    }
    // 5. Stop before cleanup if the current key has no data.
    try {
        if (!localStorage.getItem(STORAGE_KEY)) return;
        // 6. Remove the old store selection and inspect each legacy key.
        localStorage.removeItem("stockroom_active_store");
        for (const key of ["inventory_mgmt_v4", "stockroom_products"]) {
            const raw = localStorage.getItem(key);
            // 6a. Skip empty entries and parse the others.
            if (!raw) continue;
            const old = JSON.parse(raw);
            // 6b. Remove only old samples or exact copies of the current JSON.
            if (isOldSample(old.products || old) || raw === localStorage.getItem(STORAGE_KEY)) {
                localStorage.removeItem(key);
            }
        }
    } catch (error) {
        // 6c. A cleanup error does not block startup.
        console.warn("Could not clean up previous stock data.", error);
    }
}

// Migration 1 | Check old products before copying or removing legacy data.
function isOldSample(products) {
    return Array.isArray(products) &&
        // Migration 1a | Test each product for the first old sample item.
        products.some(p => p.productId === "PR-004" && p.name === "Notebook A5") &&
        // Migration 1b | If the first item exists, check for the second.
        products.some(p => p.productId === "PR-007" && p.name === "Bottled Water 500 ml");
}

// File load 1 | Startup fallback or reset -> fetch inventory.json -> isValidInventory.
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

// Validation 2 | Return the invoice check to isValidInventory.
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

// Validation 1 | Check records and call isValidSavedInvoice for saved sales and purchases.
function isValidInventory(data) {
    // 1. Require data and settings. The first failed check stops validation.
    if (!data || !data.settings) {
        return false;
    }

    // 2. Check that the currency is supported.​ has supported no execute
    const currencies = ["$", "៛", "฿", "€"];
    if (!currencies.includes(data.settings.currency)) {
        return false;
    }

    // 3. Make sure all four lists are arrays before looping over them.
    if (!Array.isArray(data.products) || !Array.isArray(data.movements) || !Array.isArray(data.sales) || !Array.isArray(data.purchases)) {
        return false;
    }

    // 4. Track product codes and repeat checks 4a-4g for each product.
    const usedCodes = [];
    for (let i = 0; i < data.products.length; i++) {
        const product = data.products[i];
        // 4a. Require a product with a string ID.
        if (!product || typeof product.productId !== "string") {
            return false;
        }
        // 4b. Check the ID format, for example PR-001.
        if (!PRODUCT_CODE.test(product.productId)) {
            return false;
        }
        // 4c. Reject duplicate IDs and remember each new ID.
        if (usedCodes.includes(product.productId)) {
            return false;
        }
        usedCodes.push(product.productId);

        // 4d. Require a name with at least one non-space character.
        if (typeof product.name !== "string" || product.name.trim() === "") {
            return false;
        }
        // 4e. Require a finite(number) price of zero or more.
        if (!Number.isFinite(product.price) || product.price < 0) {
            return false;
        }
        // 4f. Require a non-negative safe integer for quantity.(NO 1.5)
        if (!Number.isSafeInteger(product.quantity) || product.quantity < 0) {
            return false;
        }
        // 4g. Apply the same rule to the minimum stock level.
        if (!Number.isSafeInteger(product.minStock) || product.minStock < 0) {
            return false;
        }
    }

    // 5. Check each stock movement.
    for (let i = 0; i < data.movements.length; i++) {
        const movement = data.movements[i];
        // 5a. Check that the movement type has a label.
        if (!movement || !TYPE_LABEL[movement.type]) {
            return false;
        }
        // 5b. Require safe integers for both stock levels and the change.
        if (!Number.isSafeInteger(movement.before) || !Number.isSafeInteger(movement.after) || !Number.isSafeInteger(movement.change)) {
            return false;
        }
    }

    // 6. Call isValidSavedInvoice for each sale.
    for (let i = 0; i < data.sales.length; i++) {
        if (!isValidSavedInvoice(data.sales[i])) {
            return false;
        }
    }

    // 7. Call the same validator for each purchase.
    for (let i = 0; i < data.purchases.length; i++) {
        if (!isValidSavedInvoice(data.purchases[i])) {
            return false;
        }
    }

    // 8. Return true only after all checks pass.
    return true;
}

// ============================================================
// 13. Save | Save inventory as JSON in browser storage
// ============================================================

// Storage 1 | After a change, serialize inventoryData -> localStorage -> return to the caller.
function saveInventory() {
    try {
        const jsonString = JSON.stringify(inventoryData);
        localStorage.setItem(STORAGE_KEY, jsonString);
    } catch (error) {
        alert("Unable to save in this browser. Export JSON before closing.");
    }
}
