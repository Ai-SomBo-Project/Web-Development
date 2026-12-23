// ============================================================
// 08. Settings | Display storage and file options
// ============================================================

// Display the inventory settings and available file controls.
// Settings 1 | renderApp -> mount settings and prepare the actions below.
function renderSettings() {
    mountTemplate("settings-template");
    document.getElementById("settings-store-name").value = STORE_NAME;
    putIcon(document.getElementById("store-lock"), "lock");
    document.getElementById("settings-json-editor").value = JSON.stringify(inventoryData, null, 2);

    document.getElementById("clear-all-button").hidden = appState.confirmClearAllData;
    document.getElementById("clear-confirmation").hidden = !appState.confirmClearAllData;
    document.getElementById("clear-confirm-button").hidden = !appState.confirmClearAllData;
    document.getElementById("clear-cancel-button").hidden = !appState.confirmClearAllData;

    const messageElement = document.getElementById("settings-message");
    if (!appState.settingsMessage) {
        messageElement.hidden = true;
    } else {
        messageElement.hidden = false;
        const isError = appState.settingsMessage.startsWith("!");
        if (isError) {
            messageElement.classList.add("err");
            messageElement.textContent = appState.settingsMessage.slice(1);
        } else {
            messageElement.classList.add("ok");
            messageElement.textContent = appState.settingsMessage;
        }
    }
}

// ============================================================
// 14. Backup | Import, export and restore inventory data
// ============================================================

// Import 3 | File reader or pasted JSON -> parse -> isValidInventory -> saveInventory -> renderApp on success.
function importInventoryJson(text) {
    let importedData;
    try {
        importedData = JSON.parse(text);
    } catch (error) {
        appState.settingsMessage = "!That text is not valid JSON.";
        renderApp();
        return;
    }

    if (importedData && Array.isArray(importedData.products)) {
        if (!importedData.sales) {
            importedData.sales = [];
        }
        if (!importedData.purchases) {
            importedData.purchases = [];
        }
        if (!importedData.movements) {
            importedData.movements = [];
        }
        if (!importedData.settings) {
            importedData.settings = { currency: "$" };
        }
    }

    if (!isValidInventory(importedData)) {
        appState.settingsMessage = "!The JSON needs settings, products, movements, sales and purchases.";
        renderApp();
        return;
    }

    for (let i = 0; i < importedData.products.length; i++) {
        const product = importedData.products[i];
        if (!product.updatedAt) {
            product.updatedAt = new Date().toISOString();
        }
        if (!product.category) {
            product.category = "General";
        }
        if (!Number.isFinite(product.cost)) {
            product.cost = 0;
        }
    }

    inventoryData = importedData;
    appState.currentInvoice = null;
    appState.invoicePageMode = { sale: "list", purchase: "list" };
    saveInventory();

    appState.settingsMessage = "Data loaded: " + inventoryData.products.length + " products.";
    renderApp();
    toast("Data loaded");
}

// Export 1 | Export click -> prepare JSON -> start download.
function exportInventoryJson() {
    const jsonText = JSON.stringify(inventoryData, null, 2);
    const jsonFile = new Blob([jsonText], { type: "application/json" });
    const downloadUrl = URL.createObjectURL(jsonFile);

    const downloadLink = document.createElement("a");
    downloadLink.href = downloadUrl;
    downloadLink.download = "stockroom-backup.json";
    document.body.append(downloadLink);
    downloadLink.click();
    downloadLink.remove();

    // Export 2 | After the delay, release the download URL.
    setTimeout(function () {
        URL.revokeObjectURL(downloadUrl);
    }, 1000);
}

// Reset 1 | Admin request -> readInventoryFile -> saveInventory -> renderApp on success.
async function restoreSampleInventory() {
    if (!isAdmin()) {
        return;
    }
    if (!confirm("Replace all current inventory and history with sample data?")) return;
    try {
        inventoryData = await readInventoryFile();
    } catch (error) {
        appState.settingsMessage = "! Cannot load inventory.json. Current inventory kept.";
        renderApp();
        return;
    }
    saveInventory();
    appState.settingsMessage = "Sample data restored.";
    renderApp();
}

// Clear 2 | After confirmation, check role -> clear records -> saveInventory -> renderApp.
function clearInventory() {
    if (!isAdmin()) {
        return;
    }
    inventoryData.products = [];
    inventoryData.movements = [];
    inventoryData.sales = [];
    inventoryData.purchases = [];
    appState.confirmClearAllData = false;
    saveInventory();
    appState.settingsMessage = "All products and history deleted.";
    renderApp();
}
