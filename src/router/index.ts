import { createRouter, createWebHistory } from "vue-router";

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: "/",
      name: "gallery",
      component: () => import("../views/GalleryView.vue"),
    },
    {
      path: "/disenos/nuevo",
      name: "design-create",
      component: () => import("../views/EditorView.vue"),
    },
    {
      path: "/disenos/:id/editar",
      name: "design-edit",
      component: () => import("../views/EditorView.vue"),
    },
    {
      path: "/disenos/:id/generar",
      name: "design-generate",
      component: () => import("../views/GenerateView.vue"),
    },
  ],
});
