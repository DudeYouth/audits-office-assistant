import { createPinia } from "pinia";
import { createApp } from "vue";
import App from "./App.vue";
import "@univerjs/design/lib/index.css";
import "@univerjs/ui/lib/index.css";
import "@univerjs/docs-ui/lib/index.css";
import "@univerjs/sheets-ui/lib/index.css";
import "@univerjs/sheets-formula-ui/lib/index.css";
import "@univerjs/sheets-numfmt-ui/lib/index.css";
import "./styles/app.css";

const app = createApp(App);
app.use(createPinia());
app.mount("#app");
