import { defineConfig } from "@hey-api/openapi-ts";

export default defineConfig({
  input: "api/openapi/openapi.yaml",
  output: {
    path: "client/src/api/generated",
    clean: true,
  },
});
