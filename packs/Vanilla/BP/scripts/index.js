import { system, world } from "@minecraft/server";

// 注册示例插件和触发物品
world.afterEvents.worldLoad.subscribe(() => {
  system.sendScriptEvent("ponder:register", JSON.stringify({
    modId: "vanilla",
    script: "ponder_addons/vanilla/plugin.js",
    items: ["minecraft:spyglass", "minecraft:chest_minecart"],
  }));
});
