const m = /^v(\d+)\.(\d+)\.(\d+)/.exec(process.version);
if (!m) process.exit(0);
const major = Number(m[1]);
const minor = Number(m[2]);
const patch = Number(m[3]);
const ok =
  major > 14 ||
  (major === 14 && minor > 18) ||
  (major === 14 && minor === 18 && patch >= 18);
if (!ok) {
  console.error(
    `[audits-assistant] 当前 Node 为 ${process.version}，需要 >= 14.18.0（建议 18 LTS 或 20+）。\n` +
      "请执行: nvm install 20 && nvm use 20  （或从 https://nodejs.org 安装新版）",
  );
  process.exit(1);
}
