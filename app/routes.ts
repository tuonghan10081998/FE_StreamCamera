import { type RouteConfig, index, route } from "@react-router/dev/routes";

const routes: RouteConfig = [
  index("routes/home.tsx"), // trang home độc lập tại '/'
    route("layout", "routes/layout.tsx", [
    route("CameraAI", "CameraAI/CameraAI.tsx"),
  ]),
];

export default routes;
