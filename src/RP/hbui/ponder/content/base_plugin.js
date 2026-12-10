// 注册共用文本
(function () {
  const P = window.Ponder;

  P.addPlugin({
    getModId() { return "ponder"; },
    name: "Ponder",
    registerSharedText(helper) {
      helper.registerSharedText("sneak_and", "Sneak +");
      helper.registerSharedText("ctrl_and", "Ctrl +");
    },
  });
})();
