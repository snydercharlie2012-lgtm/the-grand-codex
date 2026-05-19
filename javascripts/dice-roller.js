(function() {
  function startDiceSuite() {
    if (document.getElementById("dice-roller-container")) return;

    // 1. VARIABLE TRACKER AT THE TOP BAR
    const headerActions = document.querySelector(".md-header__items") || document.querySelector(".md-header__title") || document.querySelector("header nav");
    if (headerActions && !document.getElementById("stat-vars-bar")) {
      const varsContainer = document.createElement("div");
      varsContainer.id = "stat-vars-bar";
      varsContainer.style = "display: flex; align-items: center; gap: 14px; margin-left: 20px; font-family: var(--md-text-font-family, sans-serif); font-size: 0.75rem; color: var(--md-default-fg-color--light, #808080); z-index: 99;";
      headerActions.after(varsContainer);
    }

    // 2. SIDEBAR TRAY TARGETING
    let containerTarget = document.getElementById("wiki-global-tray-wrapper");
    if (!containerTarget) {
      containerTarget = document.querySelector(".md-sidebar--primary .md-sidebar__inner");
    }
    if (!containerTarget) return;

    const rollerContainer = document.createElement("div");
    rollerContainer.id = "dice-roller-container";
    rollerContainer.style = "padding-top: 12px; border-top: 1px solid rgba(255,255,255,0.1); font-family: var(--md-text-font-family, sans-serif);";

    rollerContainer.innerHTML = `
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; padding: 0 4px;">
        <span style="font-size: 0.65rem; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: var(--md-default-fg-color--light, #808080);">Dice Rolls</span>
        <button id="add-roll-btn" style="background: none; border: none; color: var(--md-default-fg-color--light, #808080); cursor: pointer; font-size: 0.65rem; text-transform: uppercase; letter-spacing: 0.05em; padding: 0;">+ Roll</button>
      </div>
      <ul id="rolls-list" style="list-style: none; padding: 0; margin: 0;"></ul>
    `;
    containerTarget.appendChild(rollerContainer);

    let rolls = JSON.parse(localStorage.getItem("wiki_dice_rolls")) || [{ name: "Greatsword Strike", formula: "2d5" }];
    let vars = JSON.parse(localStorage.getItem("wiki_dice_vars")) || { strength: 4, dexterity: 2, intelligence: 0 };

    function saveVars() { localStorage.setItem("wiki_dice_vars", JSON.stringify(vars)); }
    function saveRolls() { localStorage.setItem("wiki_dice_rolls", JSON.stringify(rolls)); }

    function renderVariablesBar() {
      const bar = document.getElementById("stat-vars-bar");
      if (!bar) return;
      bar.innerHTML = "";
      
      Object.keys(vars).forEach(vName => {
        const wrapper = document.createElement("div");
        wrapper.style = "display: flex; align-items: center; gap: 4px; background: rgba(255,255,255,0.02); padding: 2px 6px; border-radius: 4px; border: 1px solid rgba(255,255,255,0.05);";
        wrapper.innerHTML = `
          <span style="color: var(--md-default-fg-color--light, #808080); text-transform: capitalize;">${vName}:</span>
          <input type="number" value="${vars[vName]}" style="width: 30px; background: none; color: var(--md-default-fg-color); border: none; text-align: center; font-weight: bold; font-size: 0.75rem;">
          <span class="del-var-trigger" style="cursor: pointer; opacity: 0.3; color: var(--md-default-fg-color--light); margin-left: 2px;">×</span>
        `;

        wrapper.querySelector("input").addEventListener("change", (e) => {
          vars[vName] = parseInt(e.target.value) || 0; saveVars(); renderRollsList();
        });
        wrapper.querySelector(".del-var-trigger").addEventListener("click", () => {
          delete vars[vName]; saveVars(); renderVariablesBar(); renderRollsList();
        });
        bar.appendChild(wrapper);
      });

      const addVarBtn = document.createElement("button");
      addVarBtn.innerText = "+ Var";
      addVarBtn.style = "background: none; border: none; color: var(--md-accent-fg-color, #007acc); cursor: pointer; font-size: 0.7rem; font-weight: bold; margin-left: 4px;";
      addVarBtn.addEventListener("click", () => {
        const name = prompt("Enter attribute tag name:");
        if (name && name.trim()) {
          const cleanName = name.trim().toLowerCase().replace(/[^a-z0-9]/g, "");
          if (cleanName && vars[cleanName] === undefined) {
            vars[cleanName] = 0; saveVars(); renderVariablesBar(); renderRollsList();
          }
        }
      });
      bar.appendChild(addVarBtn);
    }

    // Completely overhauled evaluation logic to support compound nested math expressions
    function parseAndRunFormula(formulaString, isVirtualRngSimulation = true) {
      let expression = (formulaString || "1d20").toLowerCase().trim();
      
      // 1. Swap attribute tags out for their actual numeric values first
      Object.keys(vars).forEach(vName => {
        const varRegex = new RegExp(`\\b${vName}\\b`, 'g');
        expression = expression.replace(varRegex, vars[vName]);
      });

      let diceBreakdowns = [];
      const diceRegex = /\b(\d+)d(\d+)\b/g;

      if (isVirtualRngSimulation) {
        // Mode A: Randomly roll and calculate values for browser view card
        let simulatedExpression = expression.replace(diceRegex, (match, countStr, sidesStr) => {
          const count = parseInt(countStr) || 1;
          const sides = parseInt(sidesStr) || 20;
          let rollsCollected = [];
          let subtotal = 0;
          
          for (let i = 0; i < count; i++) {
            let roll = Math.floor(Math.random() * sides) + 1;
            rollsCollected.push(roll);
            subtotal += roll;
          }
          
          diceBreakdowns.push(`${match} (${rollsCollected.join(', ')})`);
          return `(${subtotal})`; // Inject evaluated roll back into formula string safely using parentheses
        });

        // Strip illegal characters out to secure formula calculation string
        simulatedExpression = simulatedExpression.replace(/[^0-9+\-*/().\s]/g, "");
        let finalResultValue = 0;
        try {
          finalResultValue = Function(`"use strict"; return (${simulatedExpression})`)() || 0;
        } catch(e) {
          finalResultValue = 0;
        }

        return { total: finalResultValue, breakdownText: diceBreakdowns.join(' + ') || 'None', mathematicalString: expression };
      } else {
        // Mode B: Clean calculation and build simple string explicitly for TaleSpire formatting
        // TaleSpire needs the pure dice expressions combined without bracket evaluations disrupting their physics engine
        let taleSpireDiceList = [];
        let cleanMathStr = expression.replace(diceRegex, (match) => {
          taleSpireDiceList.push(match);
          return "0";
        });

        cleanMathStr = cleanMathStr.replace(/[^0-9+\-*/().\s]/g, "");
        let flatModifier = 0;
        try {
          flatModifier = Function(`"use strict"; return (${cleanMathStr})`)() || 0;
        } catch(e) {
          flatModifier = 0;
        }

        if (taleSpireDiceList.length === 0) taleSpireDiceList.push("1d20");
        const dicePart = taleSpireDiceList.join("+");
        
        const finalTaleSpireString = flatModifier > 0 
          ? `${dicePart}+${flatModifier}` 
          : (flatModifier < 0 ? `${dicePart}${flatModifier}` : dicePart);

        return { tsFormula: finalTaleSpireString };
      }
    }

    function displayBrowserRollResult(actionName, formulaString) {
      const oldAlert = document.getElementById("browser-roll-alert-card");
      if (oldAlert) oldAlert.remove();

      // Run live calculations through enhanced engine layout
      const resultData = parseAndRunFormula(formulaString, true);

      const card = document.createElement("div");
      card.id = "browser-roll-alert-card";
      card.style = "position: fixed; bottom: 20px; right: 20px; background: var(--md-default-bg-color, #222); border: 1px solid var(--md-accent-fg-color, #007acc); border-radius: 6px; padding: 14px; width: 280px; box-shadow: 0 4px 20px rgba(0,0,0,0.6); font-family: var(--md-text-font-family, sans-serif); z-index: 100000; animation: slideIn 0.2s ease-out;";
      
      card.innerHTML = `
        <div style="display:flex; justify-content:space-between; margin-bottom:6px; align-items:center;">
          <span style="font-weight:bold; font-size:0.8rem; color:var(--md-default-fg-color);">${actionName} (Browser)</span>
          <span id="close-roll-card" style="cursor:pointer; font-size:0.85rem; color:var(--md-default-fg-color--light); opacity:0.5;">×</span>
        </div>
        <div style="font-size:1.4rem; font-weight:bold; color:var(--md-accent-fg-color); margin-bottom:4px; text-align:center;">
          Total: ${resultData.total}
        </div>
        <div style="font-size:0.62rem; color:var(--md-default-fg-color--light); opacity:0.8; word-wrap:break-word; line-height: 1.3;">
          <div style="margin-bottom: 2px;"><strong>Rolls:</strong> ${resultData.breakdownText}</div>
          <div><strong>Formula Evaluation:</strong> <code style="background:none; color:inherit; padding:0;">${resultData.mathematicalString}</code></div>
        </div>
      `;
      document.body.appendChild(card);

      card.querySelector("#close-roll-card").addEventListener("click", () => card.remove());
      setTimeout(() => { if(card.parentNode) card.remove(); }, 8500);
    }

    function sendToTalespireViaProtocol(actionName, formulaString) {
      const resultData = parseAndRunFormula(formulaString, false);
      const cleanActionName = actionName.replace(/[^a-zA-Z0-9]/g, ""); 
      const protocolUrl = `talespire://dice/${cleanActionName}:${resultData.tsFormula}`;
      
      console.log("Triggering native protocol link execution:", protocolUrl);
      window.location.href = protocolUrl;
    }

    function openRoutingSelectionMenu(targetElement, rollName, formulaString) {
      const oldMenu = document.getElementById("roll-routing-select-menu");
      if (oldMenu) oldMenu.remove();

      const menu = document.createElement("div");
      menu.id = "roll-routing-select-menu";
      menu.style = "position: absolute; background: #1a1a1a; border: 1px solid rgba(255,255,255,0.1); border-radius: 4px; padding: 4px; z-index: 10000; box-shadow: 0 4px 12px rgba(0,0,0,0.5); display: flex; flex-direction: column; gap: 2px; font-family: var(--md-text-font-family, sans-serif);";
      
      const rect = targetElement.getBoundingClientRect();
      menu.style.top = `${window.scrollY + rect.bottom + 4}px`;
      menu.style.left = `${window.scrollX + rect.left - 70}px`;

      menu.innerHTML = `
        <button id="route-to-browser" style="background: none; border: none; color: #fff; padding: 6px 12px; text-align: left; font-size: 0.7rem; cursor: pointer; border-radius: 2px; font-weight: bold; white-space: nowrap;">💻 In Browser</button>
        <button id="route-to-talespire" style="background: none; border: none; color: var(--md-accent-fg-color, #007acc); padding: 6px 12px; text-align: left; font-size: 0.7rem; cursor: pointer; border-radius: 2px; font-weight: bold; white-space: nowrap;">⚡ TaleSpire Client</button>
      `;

      document.body.appendChild(menu);

      menu.querySelector("#route-to-browser").addEventListener("click", (e) => {
        e.stopPropagation(); displayBrowserRollResult(rollName, formulaString); menu.remove();
      });

      menu.querySelector("#route-to-talespire").addEventListener("click", (e) => {
        e.stopPropagation(); sendToTalespireViaProtocol(rollName, formulaString); menu.remove();
      });

      setTimeout(() => {
        const closeMenuHandler = (event) => {
          if (!menu.contains(event.target)) {
            menu.remove(); document.removeEventListener("click", closeMenuHandler);
          }
        };
        document.addEventListener("click", closeMenuHandler);
      }, 50);
    }

    function renderRollsList() {
      const list = document.getElementById("rolls-list");
      if (!list) return;
      list.innerHTML = "";

      rolls.forEach((roll, index) => {
        const li = document.createElement("li");
        li.style = "padding: 8px; border-radius: 4px; margin-bottom: 8px; background-color: rgba(255, 255, 255, 0.02); font-size: 0.75rem; border: 1px solid rgba(255,255,255,0.03); position: relative;";

        li.innerHTML = `
          <div style="display: flex; justify-content: space-between; align-items: center; font-weight: 600; color: var(--md-default-fg-color); margin-bottom: 4px;">
            <span style="font-weight: bold; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 110px;">${roll.name}</span>
            <div style="display: flex; gap: 8px; align-items: center;">
              <button class="ts-action-roll-trigger" style="background: var(--md-accent-fg-color, #007acc); color: white; border: none; padding: 2px 6px; border-radius: 3px; font-size: 0.65rem; cursor: pointer; font-weight: bold;">🎲 Roll</button>
              <span class="edit-roll-btn" title="Edit Formula" style="cursor: pointer; opacity: 0.4; color: var(--md-default-fg-color--light); font-size: 0.75rem; padding: 0 1px;">✎</span>
              <span class="delete-roll-btn" title="Delete" style="cursor: pointer; opacity: 0.3; color: #ff4d4d; font-size: 0.85rem; padding: 0 1px;">×</span>
            </div>
          </div>
          <div style="font-size: 0.62rem; color: var(--md-default-fg-color--light, #808080); opacity: 0.8; line-height: 1.2;">
            <div>Formula: <code style="background:none; padding:0; color:var(--md-default-fg-color);">${roll.formula}</code></div>
          </div>
        `;

        li.querySelector(".ts-action-roll-trigger").addEventListener("click", (e) => {
          e.stopPropagation(); openRoutingSelectionMenu(e.currentTarget, roll.name, roll.formula);
        });
        
        li.querySelector(".edit-roll-btn").addEventListener("click", () => openRollModalForm(roll, index));
        li.querySelector(".delete-roll-btn").addEventListener("click", () => {
          rolls.splice(index, 1); saveRolls(); renderRollsList();
        });
        list.appendChild(li);
      });
    }

    function openRollModalForm(existingRoll = null, editIndex = null) {
      const isEdit = existingRoll !== null;
      const nameVal = isEdit ? existingRoll.name : "Greatsword Strike";
      const formulaVal = isEdit ? existingRoll.formula : "2d5";

      const backdrop = document.createElement("div");
      backdrop.style = "position: fixed; top: 0; left: 0; width: 100vw; height: 100vh; background: rgba(0,0,0,0.5); backdrop-filter: blur(2px); z-index: 99999; display: flex; align-items: center; justify-content: center; font-family: var(--md-text-font-family, sans-serif);";
      
      backdrop.innerHTML = `
        <div style="background: var(--md-default-bg-color, #222); border: 1px solid rgba(255,255,255,0.08); padding: 20px; border-radius: 8px; width: 340px; box-shadow: 0 10px 25px rgba(0,0,0,0.5);">
          <h3 style="margin: 0 0 16px 0; font-size: 0.9rem; color: var(--md-default-fg-color); font-weight: bold;">${isEdit ? 'Modify Existing Roll' : 'Create New Action/Roll'}</h3>
          
          <label style="display: block; font-size: 0.65rem; text-transform: uppercase; color: var(--md-default-fg-color--light, #808080); margin-bottom: 4px; font-weight: bold;">Action Name</label>
          <input type="text" id="modal-roll-name" value="${nameVal}" style="width: 100%; padding: 8px; background: rgba(255,255,255,0.05); color: var(--md-default-fg-color); border: 1px solid rgba(255,255,255,0.1); border-radius: 4px; font-size: 0.8rem; margin-bottom: 14px;">
          
          <label style="display: block; font-size: 0.65rem; text-transform: uppercase; color: var(--md-default-fg-color--light, #808080); margin-bottom: 4px; font-weight: bold;">Formula Expression</label>
          <input type="text" id="modal-roll-formula" value="${formulaVal}" style="width: 100%; padding: 8px; background: rgba(255,255,255,0.05); color: var(--md-default-fg-color); border: 1px solid rgba(255,255,255,0.1); border-radius: 4px; font-size: 0.8rem; margin-bottom: 6px;">
          
          <div style="display: flex; justify-content: flex-end; gap: 8px; margin-top: 16px;">
            <button id="modal-roll-cancel" style="background: none; border: none; color: var(--md-default-fg-color--light, #808080); cursor: pointer; font-size: 0.75rem; padding: 6px 12px;">Cancel</button>
            <button id="modal-roll-save" style="background: var(--md-accent-fg-color, #007acc); color: white; border: none; padding: 6px 14px; border-radius: 4px; cursor: pointer; font-size: 0.75rem; font-weight: bold;">Save Roll</button>
          </div>
        </div>
      `;

      document.body.appendChild(backdrop);
      const nameInput = backdrop.querySelector("#modal-roll-name");
      const formulaInput = backdrop.querySelector("#modal-roll-formula");
      nameInput.focus();
      nameInput.select();

      backdrop.querySelector("#modal-roll-cancel").addEventListener("click", () => backdrop.remove());
      backdrop.querySelector("#modal-roll-save").addEventListener("click", () => {
        if (!nameInput.value.trim() || !formulaInput.value.trim()) return;
        
        const updatedData = { name: nameInput.value.trim(), formula: formulaInput.value.trim() };
        if (isEdit) {
          rolls[editIndex] = updatedData;
        } else {
          rolls.push(updatedData);
        }
        
        saveRolls(); renderRollsList(); backdrop.remove();
      });
    }

    document.getElementById("add-roll-btn").addEventListener("click", () => openRollModalForm());
    renderVariablesBar();
    renderRollsList();
  }

  if(!document.getElementById("roll-animation-css")) {
    const style = document.createElement("style");
    style.id = "roll-animation-css";
    style.innerHTML = `
      @keyframes slideIn { from { transform: translateY(20px); opacity: 0; } to { transform: translateY(0); opacity: 1; } }
      #roll-routing-select-menu button:hover { background: rgba(255,255,255,0.05) !important; }
    `;
    document.head.appendChild(style);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", startDiceSuite);
  } else {
    startDiceSuite();
  }
  new MutationObserver(startDiceSuite).observe(document.body, { childList: true, subtree: true });
})();