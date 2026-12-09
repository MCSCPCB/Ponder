import { system, world } from "@minecraft/server";

// 向 Ponder 主包注册本包的思索插件与可触发思索的物品列表。
world.afterEvents.worldLoad.subscribe(() => {
  system.sendScriptEvent("ponder:register", JSON.stringify({
    modId: "vanilla",
    script: "ponder_addons/vanilla/plugin.js",
    items: ["minecraft:spyglass", "minecraft:chest_minecart"],
  }));
});
