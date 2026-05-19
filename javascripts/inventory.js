window.initInventory = function() {
  if (document.getElementById("inventory-sidebar-panel")) return;

  let containerTarget = document.getElementById("wiki-global-tray-wrapper");
  if (!containerTarget) {
    containerTarget = document.querySelector(".md-sidebar--primary .md-sidebar__inner");
  }
  if (!containerTarget) return;

  const invContainer = document.createElement("div");
  invContainer.id = "inventory-sidebar-panel";
  invContainer.style.marginBottom = "24px";
  
  invContainer.innerHTML = `
    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; padding: 0 4px; font-family: var(--md-text-font-family, sans-serif);">
      <span style="font-size: 0.65rem; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: var(--md-default-fg-color--light, #808080);">Inventory</span>
      <div style="display: flex; gap: 10px;">
        <button id="add-folder-inv" style="background: none; border: none; color: var(--md-default-fg-color--light, #808080); cursor: pointer; font-size: 0.65rem; text-transform: uppercase; letter-spacing: 0.05em; padding: 0;">+ Tag Folder</button>
        <button id="clear-inv" style="background: none; border: none; color: var(--md-default-fg-color--light, #808080); cursor: pointer; font-size: 0.65rem; text-transform: uppercase; letter-spacing: 0.05em; padding: 0;">Clear</button>
      </div>
    </div>
    <ul id="inv-list" style="list-style: none; padding: 0; margin: 0 0 12px 0; font-family: var(--md-text-font-family, sans-serif);"></ul>
    <button id="add-to-inv" style="width: 100%; padding: 8px 12px; background-color: rgba(255, 255, 255, 0.02); color: var(--md-default-fg-color--light, #808080); border: 1px solid rgba(255,255,255,0.05); border-radius: 4px; cursor: pointer; font-weight: 500; font-size: 0.75rem; display: flex; align-items: center; justify-content: center; gap: 6px; font-family: var(--md-text-font-family, sans-serif);">
      Add Current Page
    </button>
  `;
  containerTarget.insertBefore(invContainer, containerTarget.firstChild);

  const invList = document.getElementById("inv-list");
  const addButton = document.getElementById("add-to-inv");
  const clearButton = document.getElementById("clear-inv");
  const addFolderButton = document.getElementById("add-folder-inv");

  let db = JSON.parse(localStorage.getItem("wiki_inventory_tags_v1")) || { items: [], folders: [] };
  function saveDB() { localStorage.setItem("wiki_inventory_tags_v1", JSON.stringify(db)); }

  function renderInventory() {
    invList.innerHTML = "";
    if (db.items.length === 0 && db.folders.length === 0) {
      invList.innerHTML = `<li style="font-style: italic; color: var(--md-default-fg-color--light, #808080); opacity: 0.5; font-size: 0.75rem; padding: 4px 6px;">Empty...</li>`;
      return;
    }

    let claimedItemIds = new Set();

    // 1. Render Tag Folders and pull items matching their assigned tags
    db.folders.forEach((folder, fIndex) => {
      const folderTag = folder.name.toLowerCase().trim();
      
      // Items match if their explicit custom item tag matches OR if the title text naturally includes the word
      const matchingItems = db.items.filter(item => {
        const customTag = (item.tag || "").toLowerCase().trim();
        return customTag === folderTag || item.title.toLowerCase().includes(folderTag);
      });

      matchingItems.forEach(item => claimedItemIds.add(item.id));

      const li = document.createElement("li");
      li.style.marginBottom = "6px";
      li.innerHTML = `
        <div class="folder-header" style="display: flex; justify-content: space-between; align-items: center; padding: 6px; background: rgba(255,255,255,0.01); border-radius: 4px; cursor: pointer; border: 1px solid rgba(255,255,255,0.02);">
          <div style="display: flex; align-items: center; gap: 6px; font-size: 0.75rem; font-weight: 600; color: var(--md-default-fg-color);">
            <span class="folder-toggle-arrow" style="font-size: 0.55rem; width: 10px; color: var(--md-default-fg-color--light, #808080);">${folder.open ? "▼" : "►"}</span>
            <span>${folder.name}</span>
          </div>
          <span class="remove-folder" style="cursor: pointer; color: var(--md-default-fg-color--light, #808080); opacity: 0.5; font-size: 0.75rem; padding: 0 4px;">×</span>
        </div>
        <ul class="folder-children" style="list-style: none; padding-left: 14px; margin: 2px 0 0 0; display: ${folder.open ? "block" : "none"}; min-height: 2px;"></ul>
      `;

      li.querySelector(".folder-header").addEventListener("click", (e) => {
        if (e.target.classList.contains("remove-folder")) return;
        folder.open = !folder.open; saveDB(); renderInventory();
      });

      li.querySelector(".remove-folder").addEventListener("click", () => {
        db.folders.splice(fIndex, 1); saveDB(); renderInventory();
      });

      const childContainer = li.querySelector(".folder-children");
      if (matchingItems.length === 0) {
        childContainer.innerHTML = `<li style="font-style: italic; color: var(--md-default-fg-color--light, #808080); opacity: 0.3; font-size: 0.65rem; padding: 2px 6px;">No matching items</li>`;
      } else {
        matchingItems.forEach(item => {
          childContainer.appendChild(createItemElement(item));
        });
      }
      invList.appendChild(li);
    });

    // 2. Render Unassigned items remaining at the root
    db.items.forEach(item => {
      if (!claimedItemIds.has(item.id)) {
        invList.appendChild(createItemElement(item));
      }
    });
  }

  function createItemElement(item) {
    const li = document.createElement("li");
    li.style = "display: flex; justify-content: space-between; align-items: center; padding: 4px 6px;";
    
    // Check if the item has an explicit custom tag to show visually
    const tagDisplay = item.tag ? `<span style="font-size:0.55rem; background:rgba(255,255,255,0.05); color:var(--md-accent-fg-color); padding:1px 4px; border-radius:3px; margin-left:6px; border:1px solid rgba(255,255,255,0.05);">${item.tag}</span>` : '';

    li.innerHTML = `
      <div style="display:flex; align-items:center; overflow:hidden; flex-grow:1; white-space:nowrap; text-overflow:ellipsis; padding-right:4px;">
        <a href="${item.url}" style="font-size: 0.75rem; color: var(--md-default-fg-color--light, #808080); text-decoration: none; overflow:hidden; text-overflow:ellipsis;">${item.title}</a>
        ${tagDisplay}
      </div>
      <div style="display: flex; align-items: center; gap: 6px;">
        <span class="edit-item-tag" title="Edit Item Tag" style="cursor: pointer; color: var(--md-default-fg-color--light, #808080); opacity: 0.4; font-size: 0.65rem; font-weight: bold; padding: 2px;">✎ Tag</span>
        <span class="remove-inv" style="cursor: pointer; color: var(--md-default-fg-color--light, #808080); opacity: 0.4; font-size: 0.75rem; padding: 0 2px;">×</span>
      </div>
    `;

    // Prompt handler to change or add an item's tag explicitly
    li.querySelector(".edit-item-tag").addEventListener("click", () => {
      openCustomPrompt("Tag Item", `Assign a custom sorting tag to this item (current: "${item.tag || 'none'}"):`, (newTag) => {
        item.tag = newTag ? newTag.trim() : "";
        saveDB(); renderInventory();
      }, item.tag || "");
    });

    li.querySelector(".remove-inv").addEventListener("click", () => {
      db.items = db.items.filter(x => x.id !== item.id); saveDB(); renderInventory();
    });
    return li;
  }

  function openCustomPrompt(title, text, callback, defaultVal = "") {
    const backdrop = document.createElement("div");
    backdrop.style = "position: fixed; top: 0; left: 0; width: 100vw; height: 100vh; background: rgba(0,0,0,0.5); backdrop-filter: blur(2px); z-index: 99999; display: flex; align-items: center; justify-content: center; font-family: var(--md-text-font-family, sans-serif);";
    backdrop.innerHTML = `
      <div style="background: var(--md-default-bg-color, #222); border: 1px solid rgba(255,255,255,0.08); padding: 20px; border-radius: 8px; width: 300px; box-shadow: 0 10px 25px rgba(0,0,0,0.5);">
        <h3 style="margin: 0 0 10px 0; font-size: 0.9rem; color: var(--md-default-fg-color); font-weight: bold;">${title}</h3>
        <p style="margin: 0 0 12px 0; font-size: 0.75rem; color: var(--md-default-fg-color--light, #808080);">${text}</p>
        <input type="text" id="custom-f-input" value="${defaultVal}" placeholder="e.g. Weapon" style="width: 100%; padding: 8px; background: rgba(255,255,255,0.05); color: var(--md-default-fg-color); border: 1px solid rgba(255,255,255,0.1); border-radius: 4px; font-size: 0.8rem; margin-bottom: 16px;">
        <div style="display: flex; justify-content: flex-end; gap: 8px;">
          <button id="custom-f-cancel" style="background: none; border: none; color: var(--md-default-fg-color--light, #808080); cursor: pointer; font-size: 0.75rem; padding: 6px 12px;">Cancel</button>
          <button id="custom-f-confirm" style="background: var(--md-accent-fg-color, #007acc); color: white; border: none; padding: 6px 14px; border-radius: 4px; cursor: pointer; font-size: 0.75rem; font-weight: bold;">Save</button>
        </div>
      </div>
    `;
    document.body.appendChild(backdrop);
    const input = backdrop.querySelector("#custom-f-input");
    input.focus();
    if(defaultVal) input.select();
    
    backdrop.querySelector("#custom-f-cancel").addEventListener("click", () => backdrop.remove());
    backdrop.querySelector("#custom-f-confirm").addEventListener("click", () => { callback(input.value); backdrop.remove(); });
    input.addEventListener("keydown", (e) => { if(e.key === "Enter") { callback(input.value); backdrop.remove(); } });
  }

  addButton.addEventListener("click", function () {
    const pageTitle = document.querySelector("h1")?.innerText || document.title;
    db.items.push({ id: "item_" + Date.now(), title: pageTitle, url: window.location.pathname, tag: "" });
    saveDB(); renderInventory();
  });

  addFolderButton.addEventListener("click", function () {
    openCustomPrompt("Create Tag Folder", "Any item with this tag name value will automatically bundle here:", (tagName) => {
      if (!tagName || !tagName.trim()) return;
      db.folders.push({ name: tagName.trim(), open: true });
      saveDB(); renderInventory();
    });
  });

  clearButton.addEventListener("click", function () {
    db = { items: [], folders: [] }; saveDB(); renderInventory();
  });

  renderInventory();
};