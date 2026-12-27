import routes from '../../../shared/api-routes.json';

// Substitui os parâmetros dinâmicos (ex.: :id, :groupId) por valores reais.
export function buildPath(template, params = {}) {
  return Object.entries(params).reduce(
    (path, [key, value]) => path.replace(`:${key}`, encodeURIComponent(value)),
    template
  );
}

// Fonte única de verdade das rotas da API (partilhada com o backend).
export const API = routes;
