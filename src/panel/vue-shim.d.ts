// ESLint's TypeScript service cannot read .vue files; vue-tsc ignores this and uses the real component types.
declare module "*.vue" {
  import { type DefineComponent } from "vue";

  const component: DefineComponent;
  export default component;
}
