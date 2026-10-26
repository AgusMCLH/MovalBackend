import { Router } from 'express';

export default class CustomRouter {
  constructor() {
    this.router = Router();
    this.init();
  }

  init() {}

  getRouter() {
    return this.router;
  }

  get(path, ...handlers) {
    this.router.get(path, ...this.wrap(handlers));
  }

  post(path, ...handlers) {
    this.router.post(path, ...this.wrap(handlers));
  }

  put(path, ...handlers) {
    this.router.put(path, ...this.wrap(handlers));
  }

  delete(path, ...handlers) {
    this.router.delete(path, ...this.wrap(handlers));
  }

  // Los middlewares pasan tal cual; el último handler se envuelve para mapear errores a HTTP.
  wrap(handlers) {
    const callback = handlers[handlers.length - 1];
    return [
      ...handlers.slice(0, -1),
      async (req, res) => {
        try {
          await callback.call(this, req, res);
        } catch (error) {
          if (error.status) return res.status(error.status).json({ error: error.message });
          console.error(error);
          res.status(500).json({ error: 'Error interno del servidor' });
        }
      },
    ];
  }
}
