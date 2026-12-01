/* 3D 场景（阶段 1：查理家外观）
 *
 * 已建：查理家外观 —— house 组内的木墙、塌顶、歪烟囱、墙根积雪、门洞，
 *      外加地面雪地与正立面补光。全部纯色材质，无贴图。
 * 未建：屋内陈设、阁楼里的微缩工厂、人物、工厂内外景、厂前小镇 —— 仍是空 Group。
 *
 * 保留的机制：渲染管线、相机与移动边界、镜头过渡（含 WASD 快进）、模式切换、
 *            巡览点位、中英双语、调试钩子。
 *
 * ── 从哪里开始加建模 ──────────────────────────────────────────────
 *   house          查理家总组            世界坐标 (-6, 0, 6)
 *     frontGroup   前墙（含前山墙）        house / attic 模式自动隐藏（进屋剖切用）
 *     roofGroup    屋顶（含后山墙、烟囱）  house / attic 模式自动隐藏
 *     interiorGroup 屋内陈设              常显
 *     atticGroup   阁楼                   只有 attic 模式显示（初始隐藏）
 *   factory        工厂总组              世界坐标 (18, 0, -2)
 *                  内部一律用局部坐标：局部 = 世界 - (18, 0, -2)
 *     factoryExt   工厂外景              outside / house / attic 模式显示
 *     factoryInt   工厂内景              只有 factory 模式显示
 *   townGroup      厂前小镇              只有 outside 模式显示
 *
 *   house / factory 两个 Group 自身也带位移与旋转，加进去的物体跟着走。
 *
 * ── 三张表，改这里就够了 ─────────────────────────────────────────
 *   MOVE_BOUNDS / MOVE_SPEED  每个模式的移动盒与速度（outside/house/attic/factory）
 *   STATIONS                  工厂内「房间站位」，在 scene3d.html 的 #stations 里配同名按钮
 *   TOUR                      巡览点位顺序，底部按钮与「自动巡览」都照它走
 *                             可选项：ref（引用 STATIONS 的 key）、polar（仰视角度上限）、
 *                             minDist（最近距离，默认按模式）
 *
 * ── 其他 ────────────────────────────────────────────────────────
 *   URL 加 ?view=<点位 key> 可直接落到某个巡览点位。
 *   控制台可用 window.__CCTF3D 调试（camera / controls / renderer / scene / snapPoint 等）。
 *
 * three.js r128（js/lib/，离线可用）· 无构建、无外部依赖
 */
(function () {
  "use strict";

  var LANG_KEY = "cctf-lang";
  var lang = "zh";
  try {
    var saved = window.localStorage.getItem(LANG_KEY);
    if (saved === "en" || saved === "zh") lang = saved;
  } catch (e) { /* 忽略：无 localStorage 时按默认中文 */ }

  var TEXT = {
    zh: {
      back: "← 返回时间线",
      title: "3D 场景",
      sub: "",
      hint: "WASD / 方向键 移动镜头 · 拖动旋转 · 滚轮缩放 · Shift 加速",
      inside: "🏠 进屋模式",
      outside: "🏠 离开屋内",
      factoryIn: "🍫 工厂模式",
      factoryOut: "🍫 离开工厂",
      stationA: "房间 1",
      stationB: "房间 2",
      stationC: "房间 3",
      stationD: "房间 4",
      tourHouse: "🏚 外观",
      tourInside: "🏠 屋内",
      tourAttic: "🪜 阁楼",
      tourRoom: "🍫 车间",
      autoTour: "▶ 自动巡览",
      autoTourStop: "⏸ 停止巡览",
    },
    en: {
      back: "← Back to timeline",
      title: "3D Scene",
      sub: "",
      hint: "WASD / arrow keys to move · drag to orbit · scroll to zoom · Shift to sprint",
      inside: "🏠 Inside house",
      outside: "🏠 Leave house",
      factoryIn: "🍫 Factory mode",
      factoryOut: "🍫 Leave factory",
      stationA: "Room 1",
      stationB: "Room 2",
      stationC: "Room 3",
      stationD: "Room 4",
      tourHouse: "🏚 Exterior",
      tourInside: "🏠 Inside",
      tourAttic: "🪜 Attic",
      tourRoom: "🍫 Factory",
      autoTour: "▶ Auto tour",
      autoTourStop: "⏸ Stop tour",
    },
  };

  var canvas = document.getElementById("scene3d");
  if (!canvas || !window.THREE) return;

  /* ============================ 渲染管线 ============================ */
  var renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputEncoding = THREE.sRGBEncoding;

  var scene = new THREE.Scene();
  scene.background = new THREE.Color(0x1b2430);   // 夜空 #1B2430
  scene.fog = new THREE.FogExp2(0x1b2430, 0.0105);

  var camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 300);
  camera.position.set(9, 8.5, 28);

  var controls = new THREE.OrbitControls(camera, canvas);
  controls.target.set(7, 2.6, -1);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.minDistance = 8;
  controls.maxDistance = 80;
  controls.maxPolarAngle = Math.PI * 0.49;
  controls.enablePan = false;
  controls.autoRotate = false;

  /* ============================ 移动边界 ============================
   * 每个模式一个三轴盒子 + 一个速度。相机只在盒内时才被夹住，从盒外不会硬夹进来。
   * 下面的数值沿用原场景的取景范围，按你的建模改即可。
   */
  var MOVE_BOUNDS = {
    outside: { x0: -36, x1: 56, y0: 1.0, y1: 30, z0: -32, z1: 42 },
    house: { x0: -8.3, x1: -3.7, y0: 0.45, y1: 1.85, z0: 4.2, z1: 9.7 },
    factory: { x0: -5, x1: 41, y0: 0.6, y1: 7.4, z0: -8.5, z1: 5.0 },
    attic: { x0: -7.45, x1: -4.55, y0: 2.0, y1: 2.95, z0: 6.0, z1: 9.7 },
  };
  var MOVE_SPEED = { outside: 16, house: 1.5, factory: 6.5, attic: 0.4 };

  var keys = { f: false, b: false, l: false, r: false, boost: false };
  var moveVec = new THREE.Vector3();
  var fwdVec = new THREE.Vector3();
  var rightVec = new THREE.Vector3();
  var upAxis = new THREE.Vector3(0, 1, 0);

  /* ============================ 纹理工具 ============================ */
  // 画一张 canvas 贴图；加建模时用它现画纹理，不必引外部图片
  function makeTex(w, h, draw) {
    var c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    draw(c.getContext("2d"), w, h);
    var t = new THREE.CanvasTexture(c);
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.encoding = THREE.sRGBEncoding;
    return t;
  }

  /* ============================ 地面 ============================
   * 雪地 #DDE3E8 一整块平面（低模不雕雪纹）。网格脚手架已移除。
   */
  var ground = new THREE.Mesh(
    new THREE.PlaneGeometry(160, 160),
    new THREE.MeshStandardMaterial({ color: 0xdde3e8, roughness: 0.95 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.02;
  scene.add(ground);

  scene.add(new THREE.HemisphereLight(0x6f6a9e, 0x141018, 0.6));

  var moonLight = new THREE.DirectionalLight(0x9fb4ff, 0.55);
  moonLight.position.set(-30, 40, -20);
  scene.add(moonLight);

  /* ============================ 场景骨架 ============================
   * 这些 Group 的位置与可见性规则已经接好，往里加物体就行，不用动机制。
   * 目前：house 有外观建模（阶段 1）；factory / townGroup 仍是空组。
   */
  var house = new THREE.Group();
  house.name = "house";
  house.position.set(-6, 0, 6);
  house.rotation.y = 0.14;
  scene.add(house);

  var frontGroup = new THREE.Group();    // 前墙：house / attic 模式隐藏
  frontGroup.name = "frontWall";
  house.add(frontGroup);

  var roofGroup = new THREE.Group();     // 屋顶：house / attic 模式隐藏
  roofGroup.name = "roof";
  house.add(roofGroup);

  var interiorGroup = new THREE.Group(); // 屋内：常显
  interiorGroup.name = "interior";
  house.add(interiorGroup);

  var atticGroup = new THREE.Group();    // 阁楼：只有 attic 模式显示
  atticGroup.name = "attic";
  atticGroup.visible = false;
  house.add(atticGroup);

  var factory = new THREE.Group();
  factory.name = "factory";
  factory.position.set(18, 0, -2);
  scene.add(factory);

  var factoryExt = new THREE.Group();    // 工厂外景：非 factory 模式显示
  factoryExt.name = "factoryExterior";
  factory.add(factoryExt);

  var factoryInt = new THREE.Group();    // 工厂内景：只有 factory 模式显示
  factoryInt.name = "factoryInterior";
  factoryInt.visible = false;
  factory.add(factoryInt);

  var townGroup = new THREE.Group();     // 厂前小镇：只有 outside 模式显示
  townGroup.name = "town";
  scene.add(townGroup);

  /* ============================ 查理家 · 阶段 1：外观 ============================
   * 尺寸口径（已定，不再自调）：
   *   外墙 5.2 × 6.1 —— 包住 MOVE_BOUNDS.house 的 4.6 × 5.5 活动盒，每边 0.3 余量
   *   一层净高 1.85（地板面 0.06 → 天花 1.91），阁楼地板 2.00，前段屋脊 3.15
   *   门洞 1.05 × 1.65 的一块矩形缺口，不做门框
   *   矮胖观感靠歪斜 / 塌顶 / 斜烟囱补偿，不靠加高
   * 朝向：正面朝局部 +Z（世界 +Z，与屋内机位对视）；塌陷一侧在局部 +X（东）。
   * 材质：一律纯色、无贴图。木墙 #6B5A4E / 塌顶 #4F443C / 雪 #DDE3E8
   * 下面所有数值都是 house 局部坐标；house 自身位移 (-6,0,6) 与 rotation.y=0.14 未改。
   */
  (function charlieHouse() {
    var C = {
      wood: 0x6b5a4e, woodD: 0x5f4f45, woodDD: 0x54463c,
      roof: 0x4f443c, roofD: 0x453b34,
      snow: 0xdde3e8, snowD: 0xcfd6dc,
      dark: 0x1a1512
    };

    var W = 5.2, D = 6.1, T = 0.14;                     // 外墙宽 / 进深 / 墙厚
    var FLOOR_TOP = 0.06, CEIL = 1.91, ATTIC_Y = 2.0;
    var RIDGE_F = 3.15, RIDGE_B = 2.8, Z_NOTCH = 0.6;   // 前 / 后段屋脊，断口在 z=0.6
    var DOOR_W = 1.05, DOOR_H = 1.65, DOOR_CX = 0.55;
    var FRONT_Z = D / 2 - T / 2, BACK_Z = -FRONT_Z;

    var mats = {};
    function m(c, r, flat) {
      r = r === undefined ? 0.92 : r;
      var k = c + "|" + r + "|" + (flat ? 1 : 0);
      if (!mats[k]) mats[k] = new THREE.MeshStandardMaterial({ color: c, roughness: r, flatShading: !!flat });
      return mats[k];
    }
    function bx(w, h, d, mm, x, y, z, parent) {
      var mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mm);
      mesh.position.set(x, y, z);
      (parent || house).add(mesh);
      return mesh;
    }
    // 一面墙 = 一叠横板：同色相、明度微差，不用贴图也读得出是木墙；skip 是缺板位（留一道破口）
    function plankWall(w, h, d, cx, cy, cz, parent, skip) {
      var pal = [C.wood, C.woodD, C.wood, C.woodDD, C.woodD];
      var n = 5, ph = h / n;
      for (var i = 0; i < n; i++) {
        if (i === skip) continue;
        bx(w, ph - 0.005, d, m(pal[i % pal.length]), cx, cy - h / 2 + ph * (i + 0.5), cz, parent);
      }
    }

    /* ---------- 地板与四面墙 ---------- */
    bx(W, FLOOR_TOP, D, m(C.woodDD), 0, FLOOR_TOP / 2, 0);                  // 室内地板
    plankWall(W, CEIL, T, 0, CEIL / 2, BACK_Z, house);                      // 后墙（-Z）
    plankWall(T, CEIL, D - 2 * T, -W / 2 + T / 2, CEIL / 2, 0, house);      // 西墙（-X，完好侧）
    plankWall(T, CEIL, D - 2 * T, W / 2 - T / 2, CEIL / 2, 0, house, 2);    // 东墙（+X，塌陷侧，缺一块板）
    // 缺板那道缝不封死：室内灯要从这里漏到屋外（阶段 2 起）

    // 前墙：两段侧板 + 门楣，中间留门洞（frontGroup：进屋 / 阁楼模式自动隐藏）
    var doorL = DOOR_CX - DOOR_W / 2, doorR = DOOR_CX + DOOR_W / 2;
    plankWall(doorL + W / 2, CEIL, T, (-W / 2 + doorL) / 2, CEIL / 2, FRONT_Z, frontGroup);
    plankWall(W / 2 - doorR, CEIL, T, (doorR + W / 2) / 2, CEIL / 2, FRONT_Z, frontGroup);
    var lintelH = CEIL - (FLOOR_TOP + DOOR_H);
    bx(DOOR_W, lintelH, T, m(C.woodD), DOOR_CX, CEIL - lintelH / 2, FRONT_Z, frontGroup);

    /* ---------- 阁楼楼板 ---------- */
    bx(W - 2 * T + 0.04, ATTIC_Y - CEIL, D - 2 * T + 0.04, m(C.woodDD), 0, (CEIL + ATTIC_Y) / 2, 0);

    /* ---------- 屋顶轮廓（山墙与坡面共用同一组数） ---------- */
    // 屋面在给定 x 处的高度；front=true 取前段（高），false 取后段（塌）
    // 东坡：拐点 x=1.7 之后一路压到檐口 1.78/1.82 —— 低于墙顶 1.91，读作「屋顶滑下来压过墙」
    function roofY(x, front) {
      var ridge = front ? RIDGE_F : RIDGE_B;
      var kink = front ? 2.28 : 2.12;      // 东坡拐点高度
      var eaveE = front ? 1.78 : 1.82;     // 东坡檐口（压在墙顶之下）
      var eaveW = front ? 2.05 : 1.95;     // 西坡檐口（完好侧，在墙顶之上）
      if (x <= -0.3) return ridge + ((x + 0.3) / -2.7) * (eaveW - ridge);
      if (x <= 1.7) return ridge + ((x + 0.3) / 2.0) * (kink - ridge);
      return kink + ((x - 1.7) / 1.45) * (eaveE - kink);
    }
    function gable(front) {
      var hw = W / 2, s = new THREE.Shape();
      s.moveTo(-hw, CEIL);
      s.lineTo(-hw, roofY(-hw, front));
      s.lineTo(-0.3, front ? RIDGE_F : RIDGE_B);
      s.lineTo(1.7, front ? 2.28 : 2.12);
      s.lineTo(hw, roofY(hw, front));
      s.lineTo(hw, CEIL);
      s.closePath();
      var mesh = new THREE.Mesh(new THREE.ShapeGeometry(s), new THREE.MeshStandardMaterial({
        color: C.woodD, roughness: 0.95, side: THREE.DoubleSide
      }));
      mesh.position.z = front ? FRONT_Z : BACK_Z;
      (front ? frontGroup : roofGroup).add(mesh);
    }
    gable(true);
    gable(false);

    /* ---------- 屋面：前段高、后段塌，东坡中段再折一次 ---------- */
    // 东坡塌下去那两截不盖雪 —— 雪已经滑到檐下，留在屋面的是裸板
    function slope(x1, y1, x2, y2, z0, z1, withSnow) {
      var dx = x2 - x1, dy = y2 - y1;
      var len = Math.sqrt(dx * dx + dy * dy), ang = Math.atan2(dy, dx);
      var cx = (x1 + x2) / 2, cy = (y1 + y2) / 2, cz = (z0 + z1) / 2, dz = z1 - z0;
      var plane = bx(len, 0.1, dz, m(C.roof, 0.95), cx, cy, cz, roofGroup);
      plane.rotation.z = ang;
      if (withSnow === false) return;
      var snow = bx(len * 0.97, 0.08, dz * 0.94, m(C.snow, 0.9, true),
        cx - 0.086 * Math.sin(ang), cy + 0.086 * Math.cos(ang), cz, roofGroup);
      snow.rotation.z = ang;
    }
    slope(-0.3, RIDGE_F, -3.0, 2.05, Z_NOTCH, 3.35);            // 西坡前段
    slope(-0.3, RIDGE_F, 1.7, 2.28, Z_NOTCH, 3.35);             // 东坡前段·靠脊
    slope(1.7, 2.28, 3.15, 1.78, Z_NOTCH, 3.35, false);         // 东坡前段·塌下去那截，裸板
    slope(-0.3, RIDGE_B, -3.0, 1.95, -3.35, Z_NOTCH);           // 西坡后段
    slope(-0.3, RIDGE_B, 1.7, 2.12, -3.35, Z_NOTCH);            // 东坡后段·靠脊
    slope(1.7, 2.12, 3.15, 1.82, -3.35, Z_NOTCH, false);        // 东坡后段·塌下去那截，裸板

    // 屋脊梁，断口处不连续（塌的那一下）
    bx(0.18, 0.1, 2.75, m(C.woodDD), -0.3, RIDGE_F + 0.02, 1.975, roofGroup);
    bx(0.18, 0.1, 3.95, m(C.woodDD), -0.3, RIDGE_B + 0.02, -1.375, roofGroup);

    // 断椽：东坡塌口两根斜插出来，西檐下三根露在外面
    var r1 = bx(0.72, 0.07, 0.12, m(C.woodDD), 2.05, 1.95, 3.08, roofGroup);
    r1.rotation.z = -0.42;
    var r2 = bx(0.6, 0.06, 0.1, m(C.woodD), 2.5, 1.72, 2.6, roofGroup);
    r2.rotation.z = -0.55;
    for (var ri = 0; ri < 3; ri++) {
      var rr = bx(0.5, 0.07, 0.1, m(C.woodDD), -2.94, 1.85, -1.7 + ri * 1.5, roofGroup);
      rr.rotation.z = 0.42;
    }

    // 东坡拐点处还没滑下去的那一撮雪
    var lump = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), m(C.snowD, 0.95, true));
    lump.position.set(1.6, 2.32, 2.0);
    lump.scale.set(0.85, 0.2, 0.7);
    roofGroup.add(lump);

    /* ---------- 烟囱（歪的，要能冒出屋脊） ---------- */
    var chimney = new THREE.Group();
    chimney.position.set(-1.5, 2.38, -0.4);
    chimney.rotation.z = 0.13;
    chimney.rotation.x = -0.07;
    roofGroup.add(chimney);
    bx(0.5, 1.15, 0.5, m(C.roofD, 0.95), 0, 0.575, 0, chimney);
    bx(0.58, 0.07, 0.58, m(C.snow, 0.9, true), 0, 1.175, 0, chimney);

    /* ---------- 墙根积雪 ---------- */
    var driftMat = m(C.snowD, 0.95, true);
    [[-3.35, 0.06, 2.5, 1.5, 0.26, 1.1], [-3.2, 0.05, -1.4, 1.35, 0.22, 1.5],
     [3.45, 0.06, 0.5, 1.3, 0.25, 1.4], [3.55, 0.05, 2.6, 1.25, 0.3, 0.95],
     [0.7, 0.05, 3.55, 1.8, 0.2, 0.95], [-1.2, 0.05, -3.55, 1.5, 0.19, 0.9],
     [2.35, 0.05, 3.15, 1.05, 0.18, 0.8]]
      .forEach(function (p) {
        var d = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 5), driftMat);
        d.position.set(p[0], p[1], p[2]);
        d.scale.set(p[3], p[4], p[5]);
        house.add(d);
      });
  })();

  // 正立面（世界 +Z 侧）正好在月光背面，补一盏暖色点光把门脸提亮；原有两盏灯不动
  var houseFrontLight = new THREE.PointLight(0xffc48a, 0.6, 10, 2);
  houseFrontLight.position.set(-5.0, 1.9, 10.7);
  scene.add(houseFrontLight);

  /* ============================ 查理家 · 阶段 2：一层起居室 + 阁楼 ============================
   * 不动阶段 1 的外观几何，只往 interiorGroup / atticGroup 里放东西。
   * 一套基准尺寸（1.7 人）：桌面 0.74、椅面 0.44、椅背 0.92、床面 0.50、柜顶 1.55、炉台 0.95。
   * 家具只放王列的那几件，中间留出走道 —— 穷人家里是空荡，不是杂物间。
   * 人物（巴克特一家、查理）留给阶段 3，这一阶段一个都不放。
   * 室内光：一层煤油灯 + 阁楼灯，不经遮挡漏到墙外，负责把东立面与门脸带出暖色。
   */
  (function charlieInterior() {
    var C = {
      wood: 0x6b5a4e, woodD: 0x5f4f45, woodDD: 0x54463c, dark: 0x1a1512,
      quilt: 0x6a5a6e, cloth: 0x7a6a52, cream: 0xfff3c4,
      brick: 0x7a3b2e, iron: 0x3d3d3d, tin: 0x8b8f96,
      choco: 0x7a4218, chocoHi: 0x8a4a1e,
      mint: 0x6fe3b5, pink: 0xf4a6c0, glass: 0xafc7d6,
      ember: 0xff9a3c, flame: 0xffc26a
    };
    var mats = {};
    function M(color, op) {
      op = op || {};
      var key = color + "|" + (op.rough === undefined ? 0.92 : op.rough) + "|" + (op.metal || 0) + "|" +
        (op.flat ? 1 : 0) + "|" + (op.opacity === undefined ? 1 : op.opacity) + "|" + (op.em || 0) + "|" + (op.ei || 0);
      if (!mats[key]) {
        var mm = new THREE.MeshStandardMaterial({
          color: color,
          roughness: op.rough === undefined ? 0.92 : op.rough,
          metalness: op.metal || 0,
          flatShading: !!op.flat,
          transparent: op.opacity !== undefined,
          opacity: op.opacity === undefined ? 1 : op.opacity
        });
        if (op.em) { mm.emissive = new THREE.Color(op.em); mm.emissiveIntensity = op.ei === undefined ? 1 : op.ei; }
        if (op.opacity !== undefined) mm.depthWrite = false;
        mats[key] = mm;
      }
      return mats[key];
    }
    function bx(w, h, d, mm, x, y, z, parent) {
      var mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mm);
      mesh.position.set(x, y, z);
      (parent || interiorGroup).add(mesh);
      return mesh;
    }
    function cyl(r1, r2, h, mm, x, y, z, parent, seg) {
      var mesh = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, seg || 10), mm);
      mesh.position.set(x, y, z);
      (parent || interiorGroup).add(mesh);
      return mesh;
    }

    /* ===================== 一层起居室 ===================== */

    // 房间净空：x ±2.46，z ±2.91，地板面 0.06，天花 1.91。门洞在 +Z 面 x 0.05…1.10。
    // 走道：x -0.35…0.45 纵贯全屋，z 1.2…2.9 横向留空，门到屋里的路是通的。

    /* ---------- 大床：占后墙，床头靠内墙 ---------- */
    // 2.05 × 1.95：四个 1.7 的人并排各占 0.51，长度 1.95 > 1.85
    var BED_X = -1.375, BED_Z = -1.885, BED_W = 2.05, BED_L = 1.95;
    bx(BED_W, 0.16, BED_L, M(C.woodD), BED_X, 0.14, BED_Z);                    // 床架
    bx(BED_W - 0.08, 0.24, BED_L - 0.08, M(C.quilt), BED_X, 0.32, BED_Z);      // 褥子
    bx(BED_W - 0.04, 0.10, BED_L - 0.5, M(C.cloth), BED_X, 0.47, BED_Z + 0.2); // 被子（床面 0.50）
    bx(BED_W, 1.10, 0.07, M(C.woodD), BED_X, 0.61, -2.87);                     // 床头板（顶 1.16）
    bx(BED_W, 0.42, 0.06, M(C.woodDD), BED_X, 0.27, -0.94);                    // 床尾板
    for (var pi = 0; pi < 4; pi++) {                                           // 四个位置先留出枕头
      bx(0.46, 0.13, 0.30, M(C.cream), -2.16 + pi * 0.52, 0.51, -2.58);
    }
    [[-2.30, -2.76], [-0.45, -2.76], [-2.30, -1.01], [-0.45, -1.01]].forEach(function (p) {  // 四条床脚
      bx(0.1, 0.06, 0.1, M(C.woodDD), p[0], 0.09, p[1]);
    });

    /* ---------- 炉子 + 柴火（后墙东角） ---------- */
    bx(0.75, 0.90, 0.60, M(C.iron, { rough: 0.8, metal: 0.25 }), 1.92, 0.51, -2.55);  // 炉体，顶 0.96
    bx(0.82, 0.06, 0.66, M(C.tin, { rough: 0.6, metal: 0.4 }), 1.92, 0.99, -2.55);    // 炉台
    bx(0.34, 0.26, 0.03, M(C.ember, { em: 0xff7a1e, ei: 1.6, rough: 0.6 }), 1.92, 0.44, -2.26); // 炉门火口
    bx(0.10, 0.90, 0.10, M(C.iron), 2.22, 1.45, -2.75);                        // 烟道
    for (var fw = 0; fw < 4; fw++) {                                           // 柴火堆
      var log = cyl(0.045, 0.045, 0.44, M(C.woodDD), 1.18 + (fw % 2) * 0.10, 0.11 + Math.floor(fw / 2) * 0.09, -2.62);
      log.rotation.x = Math.PI / 2;
    }

    /* ---------- 挂衣杆 + 外套（后墙，床头上方） ---------- */
    bx(1.30, 0.05, 0.05, M(C.woodDD), -1.55, 1.45, -2.86);
    [[-2.00, C.quilt], [-1.20, C.cloth]].forEach(function (c) {
      bx(0.22, 0.50, 0.13, M(c[1]), c[0], 1.18, -2.76);
    });

    /* ---------- 桌 + 两把椅子 ---------- */
    bx(1.40, 0.07, 0.85, M(C.wood), 1.15, 0.705, 0.75);                        // 桌面 0.74
    [[0.52, 0.39], [1.78, 0.39], [0.52, 1.11], [1.78, 1.11]].forEach(function (p) {
      bx(0.07, 0.67, 0.07, M(C.woodD), p[0], 0.395, p[1]);
    });
    function chair(x, z, side) {
      bx(0.42, 0.06, 0.42, M(C.wood), x, 0.44, z);                             // 椅面 0.44
      [[-0.16, -0.16], [0.16, -0.16], [-0.16, 0.16], [0.16, 0.16]].forEach(function (o) {
        bx(0.05, 0.41, 0.05, M(C.woodD), x + o[0], 0.235, z + o[1]);
      });
      if (side === "w") bx(0.06, 0.48, 0.42, M(C.woodD), x - 0.17, 0.68, z);   // 靠背朝 -X，人面朝东
      else bx(0.42, 0.48, 0.06, M(C.woodD), x, 0.68, z + 0.17);                 // 靠背朝 +Z，人面朝北
    }
    chair(0.20, 0.75, "w");
    chair(1.15, 1.42, "s");

    /* ---------- 柜（前墙东段，门洞右手） ---------- */
    bx(0.80, 1.49, 0.46, M(C.woodD), 1.95, 0.805, 2.66);                       // 柜体，顶 1.55
    bx(0.34, 1.20, 0.03, M(C.wood), 1.77, 0.82, 2.40);
    bx(0.34, 1.20, 0.03, M(C.wood), 2.13, 0.82, 2.40);
    bx(0.86, 0.05, 0.52, M(C.woodDD), 1.95, 1.575, 2.66);                      // 柜顶板

    /* ---------- 煤油灯（桌东头）＋ 一层主光 ---------- */
    bx(0.11, 0.05, 0.11, M(C.iron), 1.72, 0.765, 0.86);
    cyl(0.055, 0.062, 0.15, M(C.glass, { rough: 0.2, opacity: 0.4, em: 0xffb066, ei: 0.6 }), 1.72, 0.87, 0.86);
    bx(0.05, 0.07, 0.05, M(C.flame, { em: 0xffb057, ei: 2.4, rough: 0.5 }), 1.72, 0.86, 0.86);
    // 灯头在桌面上方 0.45 m：离东墙缺板缝 0.95 m、离门洞 2.4 m —— 实测两边都漏得出去
    var roomLamp = new THREE.PointLight(0xffb066, 0.90, 8.0, 2);
    roomLamp.position.set(1.72, 1.30, 0.86);
    interiorGroup.add(roomLamp);

    /* ===================== 阁楼 ===================== */

    // 楼板面 2.00，前段屋脊 3.15，净高 1.15；东坡塌下来，斜顶下更低。
    // 阁楼相机在 2.55 俯视，可视高度约 0.55 —— 工厂整体压在 0.5 以内。
    var A = atticGroup;
    var FLOOR = 2.0;

    /* ---------- 后山墙 + 小圆窗（只在阁楼模式出现） ---------- */
    var gs = new THREE.Shape();
    gs.moveTo(-2.6, 1.91); gs.lineTo(-2.6, 2.076); gs.lineTo(-0.3, 2.80);
    gs.lineTo(1.7, 2.12); gs.lineTo(2.6, 1.934); gs.lineTo(2.6, 1.91); gs.closePath();
    var gableBack = new THREE.Mesh(new THREE.ShapeGeometry(gs),
      new THREE.MeshStandardMaterial({ color: C.woodD, roughness: 0.95, side: THREE.DoubleSide }));
    gableBack.position.z = -2.98;
    A.add(gableBack);
    var win = new THREE.Mesh(new THREE.CircleGeometry(0.30, 16),
      new THREE.MeshStandardMaterial({ color: 0x2a3a4a, roughness: 0.5, emissive: 0x1b2a3a, emissiveIntensity: 0.6 }));
    win.position.set(-0.1, 2.44, -2.96);
    A.add(win);
    var winRing = new THREE.Mesh(new THREE.RingGeometry(0.30, 0.36, 16),
      new THREE.MeshStandardMaterial({ color: C.woodDD, roughness: 0.95, side: THREE.DoubleSide }));
    winRing.position.set(-0.1, 2.44, -2.955);
    A.add(winRing);

    /* ---------- 屋架：西坡五根椽子，东坡塌了只剩两根断头 ---------- */
    for (var ri = 0; ri < 5; ri++) {
      var raf = bx(2.47, 0.07, 0.06, M(C.woodD), -1.45, 2.54, -2.5 + ri * 1.25, A);
      raf.rotation.z = 0.472;
    }
    var eb1 = bx(0.90, 0.06, 0.06, M(C.woodDD), 1.15, 2.42, 0.4, A); eb1.rotation.z = -0.34;
    var eb2 = bx(0.70, 0.06, 0.06, M(C.woodDD), 1.45, 2.30, -1.2, A); eb2.rotation.z = -0.30;

    /* ---------- 阁楼灯 ---------- */
    cyl(0.05, 0.06, 0.10, M(C.iron), 0.85, 2.18, -0.95, A);
    bx(0.05, 0.07, 0.05, M(C.flame, { em: 0xffb057, ei: 2.0, rough: 0.5 }), 0.85, 2.12, -0.95, A);
    var atticLamp = new THREE.PointLight(0xffb060, 0.5, 3.4, 2);
    atticLamp.position.set(0.85, 2.26, -0.95);
    A.add(atticLamp);

    /* ---------- 薄垫（查理的铺） ---------- */
    bx(0.56, 0.05, 1.45, M(C.quilt), -1.88, FLOOR + 0.025, -1.55, A);
    bx(0.44, 0.09, 0.28, M(C.cream), -1.88, FLOOR + 0.07, -2.16, A);

    /* ---------- 牙膏盖：散在阁楼地板上的零碎小物件 ---------- */
    var CAP_R = 0.022, CAP_H = 0.024;
    var capMat = {
      cream: M(C.cream, { rough: 0.75, flat: true }), mint: M(C.mint, { rough: 0.75, flat: true }),
      pink: M(C.pink, { rough: 0.75, flat: true }), iron: M(C.iron, { rough: 0.8, flat: true }),
      brick: M(C.brick, { rough: 0.8, flat: true }), choco: M(C.choco, { rough: 0.6, flat: true })
    };
    var CAPS = [];
    function cap(x, z, key, y, tag) {
      var m = cyl(CAP_R, CAP_R, CAP_H, capMat[key], x, (y === undefined ? FLOOR : y) + CAP_H / 2, z, A, 8);
      m.userData.role = tag || "loose";
      CAPS.push(m);
      return m;
    }

    /* ---------- 微缩巧克力工厂（牙膏盖堆出来的） ---------- */
    // 朝向跟着真工厂：厂房正面朝 +Z，河在厂房前面沿 X 横贯，瀑布从厂房口朝 +Z 落进河里。
    var mini = new THREE.Group();
    mini.name = "miniFactory";
    mini.position.set(-0.30, 0, -0.22);
    A.add(mini);

    var MINICHIMNEYS = [];
    var MINIRIVER = [];

    // 主厂房体块：纸板色盒子，屋顶上压一排牙膏盖当檐
    bx(0.34, 0.20, 0.24, M(C.brick, { rough: 0.9 }), 0, FLOOR + 0.10, -0.10, mini);
    bx(0.37, 0.03, 0.27, M(C.iron, { rough: 0.9 }), 0, FLOOR + 0.215, -0.10, mini);
    for (var e = 0; e < 5; e++) {
      cap(-0.15 + e * 0.075, 0.04, e % 2 ? "cream" : "iron", FLOOR + 0.23, "roof");
    }

    // 三根细烟囱：每根 3 盖，一根歪的
    [[-0.11, -0.16, 3, 0.10], [0.00, -0.10, 4, -0.06], [0.11, -0.17, 2, 0.02]].forEach(function (c) {
      var stack = [];
      for (var k = 0; k < c[2]; k++) {
        var m = cap(c[0], c[1], "iron", FLOOR + 0.23 + k * CAP_H, "chimney");
        m.rotation.z = c[3] * (k + 1);
        stack.push(m);
      }
      MINICHIMNEYS.push(stack);
    });

    // 一道弯形凹槽当巧克力河：9 段盖沿 X 走，中间压出一道弯
    for (var seg = 0; seg < 9; seg++) {
      var t = seg / 8;
      var rx = -0.78 + t * 1.36;
      var rz = 0.30 - 0.16 * Math.sin(Math.PI * t);
      var rm = cap(rx, rz, "choco", undefined, "river");
      rm.scale.set(1.9, 0.55, 1.9);
      MINIRIVER.push(rm);
    }
    // 瀑布：从厂房口往 +Z 落进河里
    var fall = bx(0.05, 0.10, 0.02, M(C.chocoHi, { rough: 0.4, em: 0x4a2208, ei: 0.7 }), 0.00, FLOOR + 0.045, 0.10, mini);
    MINIRIVER.push(fall);

    // 散落的牙膏盖：围着工厂的小物件
    [[-0.62, 0.52, "mint"], [-0.30, 0.60, "cream"], [0.18, 0.62, "pink"], [0.55, 0.44, "mint"],
     [0.66, 0.12, "cream"], [-0.72, 0.18, "pink"], [-0.50, -0.30, "cream"], [0.42, -0.34, "brick"],
     [0.24, -0.42, "iron"], [-0.20, -0.48, "mint"], [0.72, -0.16, "cream"], [-0.86, -0.06, "brick"]]
      .forEach(function (s) { cap(s[0], s[1], s[2]); });

    atticGroup.userData.miniFactory = mini;
    atticGroup.userData.miniChimneys = MINICHIMNEYS;
    atticGroup.userData.miniRiver = MINIRIVER;
    atticGroup.userData.toothpasteCaps = CAPS;
atticGroup.userData.miniFactoryCaps = CAPS.filter(function (c) { return c.userData.role !== "loose"; });
  })();


  /* ===== 人物 =====
   * 七个：一层六人（父亲 / 母亲 / 四位祖父母），阁楼一人（查理）。
   * 全部纯色、无贴图，只吃阶段 2 的室内灯，不给人物单独加灯。
   * 每个人物是独立 Group，正面 = 局部 +Z（鼻子与衣领都在 +Z 面），用 rotation.y 定朝向。
   * 站立基准 1.70：胸 0.44 宽 / 胯 0.36 深 —— 肩略宽于腰；头 Ø0.24 = 身高 1/7；四肢是从肩、胯伸出的细长盒。
   * 祖父母只做头与肩，身体交给阶段 2 的被子盖住（不做全身再盖，避免穿模）。
   */
  (function charlieFamily() {
    var SKIN = 0xe8c4a0, SHOE = 0x2a2420;
    var mats = {};
    function M(c, r) {
      var k = c + "|" + r;
      if (!mats[k]) mats[k] = new THREE.MeshStandardMaterial({ color: c, roughness: r });
      return mats[k];
    }
    function bx(w, h, d, m, x, y, z, p) {
      var mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
      mesh.position.set(x, y, z);
      (p || interiorGroup).add(mesh);
      return mesh;
    }
    function sph(r, m, x, y, z, p) {
      var mesh = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), m);
      mesh.position.set(x, y, z);
      (p || interiorGroup).add(mesh);
      return mesh;
    }

    /* ---------- 站立的人（1.70 基准，按身高等比缩放） ---------- */
    function standing(opt) {
      var g = new THREE.Group();
      g.name = opt.name;
      var skin = M(SKIN, 0.85), cloth = M(opt.cloth, 0.95), hairM = M(opt.hair, 0.95);
      var collar = M(opt.collar, 0.9), shoe = M(SHOE, 0.95);

      bx(0.11, 0.56, 0.11, cloth, -0.085, 0.34, 0, g);        // 腿（从胯往下）
      bx(0.11, 0.56, 0.11, cloth, 0.085, 0.34, 0, g);
      bx(0.13, 0.06, 0.22, shoe, -0.085, 0.03, 0.03, g);       // 脚
      bx(0.13, 0.06, 0.22, shoe, 0.085, 0.03, 0.03, g);
      bx(0.36, 0.36, 0.22, cloth, 0, 0.80, 0, g);              // 胯（窄）
      bx(0.44, 0.44, 0.24, cloth, 0, 1.20, 0, g);              // 胸（宽）→ 肩略宽于腰
      bx(0.10, 0.48, 0.10, cloth, -0.265, 1.16, 0, g);         // 手臂：从肩伸出
      bx(0.10, 0.48, 0.10, cloth, 0.265, 1.16, 0, g);
      bx(0.095, 0.10, 0.095, skin, -0.265, 0.87, 0, g);        // 手
      bx(0.095, 0.10, 0.095, skin, 0.265, 0.87, 0, g);
      bx(0.10, 0.12, 0.10, skin, 0, 1.48, 0, g);               // 颈
      sph(0.12, skin, 0, 1.58, 0, g);                          // 头 Ø0.24
      var hm = sph(0.128, hairM, 0, 1.60, -0.015, g);          // 头发
      hm.scale.set(1.02, 0.80, 1.02);
      bx(0.05, 0.05, 0.055, skin, 0, 1.565, 0.115, g);         // 鼻子（正面 +Z）
      bx(0.24, 0.07, 0.02, collar, 0, 1.38, 0.125, g);         // 衣领（正面 +Z，对比色）

      var s = opt.h / 1.70;
      g.scale.setScalar(s);
      g.position.set(opt.x, opt.y, opt.z);
      g.rotation.y = opt.ry || 0;
      (opt.parent || interiorGroup).add(g);
      return g;
    }

    /* ---------- 躺着的祖父母：只有头与肩（原点在头心） ---------- */
    function lying(opt) {
      var g = new THREE.Group();
      g.name = opt.name;
      var skin = M(SKIN, 0.85), hairM = M(opt.hair, 0.95), cloth = M(opt.cloth, 0.95);

      sph(0.12, skin, 0, 0, 0, g);                             // 头 Ø0.24，底面 0.575 正好压在枕面上
      bx(0.05, 0.055, 0.06, skin, 0, 0.125, 0.02, g);          // 鼻子朝上 = 脸朝天
      var hm = sph(0.126, hairM, 0, -0.03, -0.035, g);         // 头发：压枕那一侧 + 朝床头那一侧
      hm.scale.set(1.04, 0.72, 1.06);
      bx(0.11, 0.12, 0.10, skin, 0, -0.09, 0.115, g);          // 颈
      bx(0.46, 0.13, 0.20, cloth, 0, -0.13, 0.26, g);          // 肩：露出被面一截，其余压进被子下面

      g.position.set(opt.x, 0.695, opt.z);                     // 0.695 = 枕面 0.575 + 头半径 0.12
      (opt.parent || interiorGroup).add(g);
      return g;
    }

    /* ---------- 父亲 / 母亲：站在起居室空地上，面对面，都不背对门洞 ---------- */
    // 父亲在 (−1.45, 1.95)，脸朝母亲；母亲在 (−0.60, 1.45)，脸朝父亲
    standing({ name: "father", h: 1.70, cloth: 0x4a5a6a, hair: 0x3a2a1e, collar: 0xd8d2c4,
      x: -1.45, y: 0.06, z: 1.95, ry: 2.103 });
    standing({ name: "mother", h: 1.70, cloth: 0x6a4a5a, hair: 0x5a3a26, collar: 0xd8d2c4,
      x: -0.60, y: 0.06, z: 1.45, ry: -1.038 });

    /* ---------- 四位祖父母：躺在大床上，四人头都朝床头（−Z），分别在阶段 2 的四个枕头位 ---------- */
    var PILLOW_X = [-2.16, -1.64, -1.12, -0.60];
    lying({ name: "grandpaJoe", hair: 0xe9e7e3, cloth: 0x53617a, x: PILLOW_X[0], z: -2.56 });
    lying({ name: "grandmaJosephine", hair: 0xcfc9bd, cloth: 0x8a5f6b, x: PILLOW_X[1], z: -2.56 });
    lying({ name: "grandmaGeorgina", hair: 0xdc8a4a, cloth: 0x5f7a6a, x: PILLOW_X[2], z: -2.56 });
    lying({ name: "grandpaGeorge", hair: 0xbdb8ae, cloth: 0x7a5a3a, x: PILLOW_X[3], z: -2.56 });

    /* ---------- 查理：阁楼里站着，脸朝阁楼中央（他的微缩工厂） ---------- */
    // 阁楼净高最高处只有 1.14（屋脊底下 x≈−0.32），查理 1.20 只有站在这里才不探出屋顶。
    standing({ name: "charlie", h: 1.20, cloth: 0x6a7a5a, hair: 0x8a6a3a, collar: 0xfff3c4,
      x: -0.30, y: 2.00, z: 0.95, ry: 2.80, parent: atticGroup });
  })();

  /* ============================ 房间站位 ============================
   * 工厂内每个「房间」一个机位。数值是世界坐标；内部建模用局部坐标（减 (18,0,-2)）。
   * 在 scene3d.html 的 #stations 里给每个 key 配一个按钮 data-st="key"。
   */
  var STATIONS = {
    choco: { pos: new THREE.Vector3(3.5, 3.6, 4.4), tgt: new THREE.Vector3(3.5, 1.1, -3.6) },
    invent: { pos: new THREE.Vector3(17, 3.4, 4.6), tgt: new THREE.Vector3(17, 1.3, -2.2) },
    nut: { pos: new THREE.Vector3(28, 3.4, 4.6), tgt: new THREE.Vector3(28, 1.3, -2.2) },
    tv: { pos: new THREE.Vector3(37, 3.5, 4.6), tgt: new THREE.Vector3(37, 1.5, -3.4) },
  };

  /* ============================ 巡览点位 ============================
   * 顺序即「自动巡览」的推进顺序。
   * ref:     引用 STATIONS 的 key（房间点位不用重复写坐标）
   * polar:   该点位的俯仰上限（单位 π，默认 outside 0.49、其他 0.52）
   * minDist: 该点位允许的最近距离（默认按模式）
   */
  var TOUR = [
    { key: "houseOut", mode: "outside", minDist: 3.5, pos: new THREE.Vector3(-2.2, 2.0, 10.0), tgt: new THREE.Vector3(-6, 1.5, 6.0) },
    { key: "houseIn", mode: "house", pos: new THREE.Vector3(-6, 1.5, 9.9), tgt: new THREE.Vector3(-6, 0.75, 6.0) },
    { key: "attic", mode: "attic", pos: new THREE.Vector3(-6, 2.55, 7.4), tgt: new THREE.Vector3(-6, 2.05, 6.15) },
    { key: "room", mode: "factory", ref: "invent" },
  ];

  var OUTSIDE_CAM = { pos: new THREE.Vector3(9, 8.5, 28), tgt: new THREE.Vector3(7, 2.6, -1) };
  var HOUSE_CAM = { pos: new THREE.Vector3(-6, 1.5, 9.9), tgt: new THREE.Vector3(-6, 0.75, 6.0) };
  var ATTIC_CAM = { pos: new THREE.Vector3(-6, 2.55, 7.4), tgt: new THREE.Vector3(-6, 2.05, 6.15) };

  /* ============================ 视角模式 ============================ */
  var mode = "outside";
  var camTween = null;
  var station = "choco";
  var tourIndex = 0;
  var autoTour = false;
  var autoTourTimer = 0;
  var TOUR_INTERVAL = 5.5;

  var btnInside = document.getElementById("btnInside");
  var btnFactory = document.getElementById("btnFactory");

  function tweenCam(to, dur) {
    camTween = {
      fromPos: camera.position.clone(),
      toPos: to.pos.clone(),
      fromTgt: controls.target.clone(),
      toTgt: to.tgt.clone(),
      t: 0,
      dur: dur,
    };
  }

  function tourPointPos(p) {
    return p.ref ? STATIONS[p.ref].pos.clone() : p.pos.clone();
  }
  function tourPointTgt(p) {
    return p.ref ? STATIONS[p.ref].tgt.clone() : p.tgt.clone();
  }
  function applyPointLimit(p) {
    controls.maxPolarAngle = p && p.polar ? Math.PI * p.polar : (mode === "outside" ? Math.PI * 0.49 : Math.PI * 0.52);
    controls.minDistance = p && p.minDist ? p.minDist
      : (mode === "house" ? 1.6 : mode === "attic" ? 0.7 : mode === "factory" ? 2.2 : 8);
  }

  // 哪个模式显示哪些 Group，全在这里
  function applyModeVisuals() {
    var inHouse = mode === "house";
    var inAttic = mode === "attic";
    var inFactory = mode === "factory";
    frontGroup.visible = !inHouse && !inAttic;
    roofGroup.visible = !inHouse && !inAttic;
    atticGroup.visible = inAttic;
    factoryExt.visible = !inFactory;
    factoryInt.visible = inFactory;
    house.visible = !inFactory;
    townGroup.visible = mode === "outside";
    var st = document.getElementById("stations");
    if (st) st.hidden = !inFactory;
    controls.maxPolarAngle = mode === "outside" ? Math.PI * 0.49 : Math.PI * 0.52;
    controls.minDistance = inHouse ? 1.6 : inAttic ? 0.7 : inFactory ? 2.2 : 8;
    controls.maxDistance = inHouse ? 16 : inAttic ? 12 : inFactory ? 24 : 80;
  }

  function setMode(next) {
    if (next === mode) return;
    mode = next;
    applyModeVisuals();
    if (next === "factory") station = "choco";
    var cam = next === "house" ? HOUSE_CAM : next === "attic" ? ATTIC_CAM : next === "factory" ? STATIONS[station] : OUTSIDE_CAM;
    tweenCam(cam, 0.95);
    updateButtons();
    var btns = document.querySelectorAll("#stations [data-st]");
    for (var i = 0; i < btns.length; i++) {
      btns[i].classList.toggle("active", next === "factory" && btns[i].getAttribute("data-st") === station);
    }
  }

  function updateButtons() {
    btnInside.textContent = mode === "house" ? TEXT[lang].outside : TEXT[lang].inside;
    btnFactory.textContent = mode === "factory" ? TEXT[lang].factoryOut : TEXT[lang].factoryIn;
    var ab = document.getElementById("btnAuto");
    if (ab) ab.textContent = autoTour ? TEXT[lang].autoTourStop : TEXT[lang].autoTour;
  }

  btnInside.addEventListener("click", function () { setMode(mode === "house" ? "outside" : "house"); });
  btnFactory.addEventListener("click", function () { setMode(mode === "factory" ? "outside" : "factory"); });

  // 房间切换（#stations 里的按钮）
  function setStation(key) {
    if (!STATIONS[key]) return;
    station = key;
    controls.maxPolarAngle = Math.PI * 0.52;
    tweenCam(STATIONS[key], 0.9);
    var btns = document.querySelectorAll("#stations [data-st]");
    for (var i = 0; i < btns.length; i++) {
      btns[i].classList.toggle("active", btns[i].getAttribute("data-st") === key);
    }
  }
  var stBtns = document.querySelectorAll("#stations [data-st]");
  for (var sti = 0; sti < stBtns.length; sti++) {
    (function (b) {
      b.addEventListener("click", function () { setStation(b.getAttribute("data-st")); });
    })(stBtns[sti]);
  }

  /* ---------- 巡览 ---------- */
  function highlightTour(key) {
    var tb = document.querySelectorAll("#tour [data-pt]");
    for (var i = 0; i < tb.length; i++) {
      tb[i].classList.toggle("active", tb[i].getAttribute("data-pt") === key);
    }
  }

  function focusPoint(key) {
    var idx = -1;
    for (var i = 0; i < TOUR.length; i++) {
      if (TOUR[i].key === key) { idx = i; break; }
    }
    if (idx < 0) return;
    var p = TOUR[idx];
    if (p.ref) station = p.ref;
    if (p.mode !== mode) {
      mode = p.mode;
      applyModeVisuals();
      updateButtons();
    }
    applyPointLimit(p);
    tweenCam({ pos: tourPointPos(p), tgt: tourPointTgt(p) }, 1.05);
    tourIndex = idx;
    autoTourTimer = 0;
    highlightTour(key);
    var sbtns = document.querySelectorAll("#stations [data-st]");
    for (var s = 0; s < sbtns.length; s++) {
      sbtns[s].classList.toggle("active", !!p.ref && sbtns[s].getAttribute("data-st") === p.ref);
    }
  }

  function setAutoTour(on) {
    autoTour = !!on;
    autoTourTimer = 0;
    updateButtons();
    var ab = document.getElementById("btnAuto");
    if (ab) ab.classList.toggle("active", autoTour);
    if (autoTour) focusPoint(TOUR[tourIndex].key);
  }

  (function buildTourBar() {
    var bar = document.getElementById("tour");
    if (!bar) return;
    var html = '<button id="btnAuto" type="button" class="tour-auto"></button>';
    for (var i = 0; i < TOUR.length; i++) {
      html += '<button type="button" data-pt="' + TOUR[i].key + '"></button>';
    }
    bar.innerHTML = html;
    document.getElementById("btnAuto").addEventListener("click", function () { setAutoTour(!autoTour); });
    var pts = bar.querySelectorAll("[data-pt]");
    for (var j = 0; j < pts.length; j++) {
      (function (b) {
        b.addEventListener("click", function () {
          if (autoTour) setAutoTour(false);
          focusPoint(b.getAttribute("data-pt"));
        });
      })(pts[j]);
    }
  })();

  /* ============================ 调试钩子 ============================ */
  function snapMode(next) {
    camTween = null;
    mode = next;
    if (next === "factory") station = "choco";
    applyModeVisuals();
    var cam = next === "house" ? HOUSE_CAM : next === "attic" ? ATTIC_CAM : next === "factory" ? STATIONS[station] : OUTSIDE_CAM;
    camera.position.copy(cam.pos);
    controls.target.copy(cam.tgt);
    controls.update();
    updateButtons();
  }
  function snapStation(key) {
    if (!STATIONS[key]) return;
    station = key;
    camTween = null;
    camera.position.copy(STATIONS[key].pos);
    controls.target.copy(STATIONS[key].tgt);
    controls.update();
    var btns = document.querySelectorAll("#stations [data-st]");
    for (var i = 0; i < btns.length; i++) {
      btns[i].classList.toggle("active", btns[i].getAttribute("data-st") === key);
    }
  }
  function snapPoint(key) {
    var idx = -1;
    for (var i = 0; i < TOUR.length; i++) {
      if (TOUR[i].key === key) { idx = i; break; }
    }
    if (idx < 0) return;
    var p = TOUR[idx];
    if (p.ref) station = p.ref;
    camTween = null;
    if (p.mode !== mode) {
      mode = p.mode;
      applyModeVisuals();
    }
    applyPointLimit(p);
    camera.position.copy(tourPointPos(p));
    controls.target.copy(tourPointTgt(p));
    controls.update();
    updateButtons();
    tourIndex = idx;
    highlightTour(key);
  }
  window.__CCTF3D = {
    camera: camera, controls: controls, renderer: renderer, scene: scene, setMode: setMode,
    snap: snapMode, snapStation: snapStation,
    focusPoint: focusPoint, snapPoint: snapPoint, TOUR: TOUR, STATIONS: STATIONS,
    getMode: function () { return mode; },
  };

  // ?view=attic 之类可直接落到某个巡览点位
  (function applyViewParam() {
    var m = /[?&]view=([A-Za-z]+)/.exec(window.location.search);
    if (!m) return;
    snapPoint(m[1]);
  })();

  /* ============================ 语言 ============================ */
  function applyLang() {
    var t = TEXT[lang];
    document.documentElement.lang = lang === "zh" ? "zh-CN" : "en";
    document.title = t.title;
    document.getElementById("backLink").textContent = t.back;
    document.getElementById("sceneTitle").textContent = t.title;
    document.getElementById("sceneSub").textContent = t.sub;
    document.getElementById("hint").textContent = t.hint;
    document.getElementById("langToggle").textContent = lang === "zh" ? "EN" : "中文";
    updateButtons();
    var map = { choco: t.stationA, invent: t.stationB, nut: t.stationC, tv: t.stationD };
    var btns2 = document.querySelectorAll("#stations [data-st]");
    for (var i = 0; i < btns2.length; i++) {
      var k = btns2[i].getAttribute("data-st");
      if (map[k]) btns2[i].textContent = map[k];
    }
    var ptMap = {
      houseOut: t.tourHouse, houseIn: t.tourInside, attic: t.tourAttic, room: t.tourRoom,
    };
    var tbtns = document.querySelectorAll("#tour [data-pt]");
    for (var ti = 0; ti < tbtns.length; ti++) {
      var pk = tbtns[ti].getAttribute("data-pt");
      if (ptMap[pk]) tbtns[ti].textContent = ptMap[pk];
    }
  }
  document.getElementById("langToggle").addEventListener("click", function () {
    lang = lang === "zh" ? "en" : "zh";
    try { window.localStorage.setItem(LANG_KEY, lang); } catch (e) { /* 忽略 */ }
    applyLang();
  });
  applyModeVisuals();
  highlightTour(TOUR[tourIndex].key);
  applyLang();

  /* ============================ 输入 ============================ */
  window.addEventListener("keydown", function (e) {
    var k = e.key.toLowerCase();
    var isMove = (k === "w" || k === "a" || k === "s" || k === "d" ||
      k === "arrowup" || k === "arrowdown" || k === "arrowleft" || k === "arrowright");
    if (isMove) {
      e.preventDefault();
      // 手动移动只停掉「自动巡览」，不取消正在飞的镜头过渡（过渡仍按快进处理）
      if (autoTour) setAutoTour(false);
      // 镜头还在飞向目标时：把剩下的过渡压缩到极短（但不瞬移、不取消），让它立刻到位再接管
      if (camTween) camTween.dur = Math.max(camTween.t, 0.0001);
      if (k === "w" || k === "arrowup") keys.f = true;
      if (k === "s" || k === "arrowdown") keys.b = true;
      if (k === "a" || k === "arrowleft") keys.l = true;
      if (k === "d" || k === "arrowright") keys.r = true;
    }
    if (e.shiftKey) keys.boost = true;
  });
  window.addEventListener("keyup", function (e) {
    var k = e.key.toLowerCase();
    if (k === "w" || k === "arrowup") keys.f = false;
    if (k === "s" || k === "arrowdown") keys.b = false;
    if (k === "a" || k === "arrowleft") keys.l = false;
    if (k === "d" || k === "arrowright") keys.r = false;
    if (!e.shiftKey) keys.boost = false;
  });
  window.addEventListener("blur", function () {
    keys.f = keys.b = keys.l = keys.r = keys.boost = false;
  });
  controls.addEventListener("start", function () { if (autoTour) setAutoTour(false); });

  function applyKeyboardMove(dt) {
    if (camTween) return; // 镜头飞行过渡中先不接管
    if (!(keys.f || keys.b || keys.l || keys.r)) return;
    var b = MOVE_BOUNDS[mode] || MOVE_BOUNDS.outside;
    var speed = (MOVE_SPEED[mode] || 16) * (keys.boost ? 2 : 1);

    camera.getWorldDirection(fwdVec);
    fwdVec.y = 0;
    if (fwdVec.lengthSq() < 1e-6) fwdVec.set(0, 0, -1);
    fwdVec.normalize();
    rightVec.crossVectors(fwdVec, upAxis).normalize();

    moveVec.set(0, 0, 0);
    if (keys.f) moveVec.add(fwdVec);
    if (keys.b) moveVec.sub(fwdVec);
    if (keys.r) moveVec.add(rightVec);
    if (keys.l) moveVec.sub(rightVec);
    if (moveVec.lengthSq() < 1e-6) return;
    moveVec.normalize().multiplyScalar(speed * dt);

    var cur = camera.position;
    var inside = cur.x >= b.x0 && cur.x <= b.x1 && cur.y >= b.y0 && cur.y <= b.y1 && cur.z >= b.z0 && cur.z <= b.z1;
    var nx = cur.x + moveVec.x, ny = cur.y + moveVec.y, nz = cur.z + moveVec.z;
    if (inside) {
      // 只在边界内时限制越界，绝不从外面硬夹进来
      nx = Math.min(b.x1, Math.max(b.x0, nx));
      ny = Math.min(b.y1, Math.max(b.y0, ny));
      nz = Math.min(b.z1, Math.max(b.z0, nz));
    }
    var dx = nx - camera.position.x, dy = ny - camera.position.y, dz = nz - camera.position.z;
    camera.position.set(nx, ny, nz);
    controls.target.x += dx;
    controls.target.y += dy;
    controls.target.z += dz;
    controls.target.x = Math.min(b.x1 + 4, Math.max(b.x0 - 4, controls.target.x));
    controls.target.z = Math.min(b.z1 + 4, Math.max(b.z0 - 4, controls.target.z));
  }

  /* ============================ 主循环 ============================ */
  var clock = new THREE.Clock();
  var t0 = clock.getElapsedTime();

  function animate() {
    requestAnimationFrame(animate);
    var t = clock.getElapsedTime();
    var dt = Math.min(t - t0, 0.05);
    t0 = t;

    if (camTween) {
      camTween.t += dt / camTween.dur;
      var k = Math.min(1, Math.max(0, camTween.t));
      var e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      camera.position.lerpVectors(camTween.fromPos, camTween.toPos, e);
      controls.target.lerpVectors(camTween.fromTgt, camTween.toTgt, e);
      camera.lookAt(controls.target);
      if (k >= 1) camTween = null;
    } else {
      applyKeyboardMove(dt);
      controls.update();
    }

    // 自动巡览：只在镜头停稳后才推进下一点，不打断正在飞的过渡
    if (autoTour && !camTween) {
      autoTourTimer += dt;
      if (autoTourTimer > TOUR_INTERVAL) {
        autoTourTimer = 0;
        tourIndex = (tourIndex + 1) % TOUR.length;
        focusPoint(TOUR[tourIndex].key);
      }
    }

    renderer.render(scene, camera);
  }

  window.addEventListener("resize", function () {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  animate();
})();
