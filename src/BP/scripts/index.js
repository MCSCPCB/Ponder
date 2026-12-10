import { system, world, CommandPermissionLevel, CustomCommandParamType, CustomCommandStatus } from "@minecraft/server";
import { CustomForm } from "@minecraft/server-ui";

// 保存插件和触发物品
const addons = new Map();

system.afterEvents.scriptEventReceive.subscribe((event) => {
  if (event.id !== "ponder:register") return;
  let data;
  try { data = JSON.parse(event.message); } catch (e) { return; }
  if (!data || typeof data !== "object") return;
  const { modId, script, items } = data;
  if (!/^[a-z0-9_.-]+$/.test(modId) || !/^ponder_addons\/[a-z0-9_.-]+\/[a-z0-9_./-]+\.js$/.test(script) || script.includes("..")
    || !Array.isArray(items) || items.some(id => typeof id !== "string" || !/^[a-z0-9_.-]+:[a-z0-9_./-]+$/.test(id))) return;
  addons.set(modId, { script, items });
  console.warn("[Ponder] 已注册 " + modId + " " + script + " 物品=" + JSON.stringify(items));
});

const hasPonder = (itemId) => [...addons.values()].some((a) => a.items.includes(itemId));

// 生成带时间戳的请求标记
const marker = (itemId, stamp) => "ponder:" + itemId + "#" + stamp + ";";
const addonMarker = () => "ponder.addons:" + JSON.stringify([...addons].filter(([, a]) => a.script).map(([modId, a]) => ({ modId, script: a.script }))) + ";";
// 指定备用关闭按钮标签
const CLOSE_LABEL = "ponder:close;";

// 打开思索表单
function openPonder(player, itemId) {
  // 合并物品标记和插件列表
  const mark = marker(itemId, Date.now()) + addonMarker();
  console.warn("[Ponder] 打开 " + mark);
  const form = new CustomForm(player, mark);
  form.label(mark).button(CLOSE_LABEL, () => form.close()).closeButton();
  void form.show();
}

// 处理物品使用和潜行用书
world.afterEvents.itemUse.subscribe((event) => {
  const player = event.source;
  const itemId = event.itemStack?.typeId;
  if (player?.typeId !== "minecraft:player") return;
  if (itemId === "minecraft:book" && player.isSneaking) openPonder(player, "ponder:tags");
  else if (hasPonder(itemId)) openPonder(player, itemId);
});

// 注册思索命令
system.beforeEvents.startup.subscribe((event) => {
  const registry = event.customCommandRegistry;
  registry.registerCommand({
    name: "ponder:ponder",
    description: "ponder.command.ponder",
    permissionLevel: CommandPermissionLevel.Any,
    cheatsRequired: false,
    optionalParameters: [
      { name: "ponder.command.scene", type: CustomCommandParamType.String },
      { name: "ponder.command.players", type: CustomCommandParamType.PlayerSelector },
    ],
  }, (origin, scene, targets) => {
    const player = origin.sourceEntity;
    if (!targets && (!player || player.typeId !== "minecraft:player")) return { status: CustomCommandStatus.Failure, message: "A player is required" };
    if (targets && player && (player.typeId !== "minecraft:player" || !(player.commandPermissionLevel >= CommandPermissionLevel.GameDirectors)))
      return { status: CustomCommandStatus.Failure, message: "Operator permission is required to open Ponder for other players" };
    let id = !scene || scene === "tags" ? "ponder:tags" : scene === "index" ? "ponder:index" : scene;
    if (!id.includes(":")) id = "minecraft:" + id;
    if (!/^[a-z0-9_.-]+:[a-z0-9_./-]+$/.test(id)) return { status: CustomCommandStatus.Failure, message: "Invalid scene id: " + scene };
    const players = targets || [player];
    system.run(() => players.forEach(p => openPonder(p, id)));
    return { status: CustomCommandStatus.Success };
  });
});
