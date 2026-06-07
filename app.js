const express = require("express");
const { createClient } = require("@supabase/supabase-js");
const ws = require("ws");
require("dotenv").config();

const port = process.env.PORT || 3000;

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
  {
    realtime: {
      transport: ws,
    },
  },
);

const app = express();

app.use(express.json());

const authMiddleware = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader) {
      return res.status(401).json({ error: "Token não enviado" });
    }

    const token = authHeader.split(" ")[1];

    const {
      data: { user },
      error,
    } = await supabase.auth.getUser(token);

    if (error || !user) {
      return res.status(401).json({ error: "Token inválido" });
    }

    req.user = user;
    next();
  } catch {
    return res.status(500).json({ error: "Erro ao autenticar" });
  }
};

app.get("/health", (_req, res) => {
  return res.json({ ok: true });
});

app.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      return res.status(401).json({ error: "Credenciais inválidas" });
    }

    return res.json(data);
  } catch {
    return res.status(500).json({ error: "Erro ao login" });
  }
});

app.get("/products", authMiddleware, async (req, res) => {
  const user = req.user.id;

  const { data, error } = await supabase
    .from("products")
    .select("*")
    .eq("user_id", user);

  if (error) {
    return res.status(500).json({ error: "Erro ao buscar dados" });
  }

  return res.json({ products: data });
});

app.get("/products/:id", authMiddleware, async (req, res) => {
  const user = req.user.id;
  const { id } = req.params;

  const { data, error } = await supabase
    .from("products")
    .select("*")
    .eq("id", id)
    .eq("user_id", user)
    .single();

  if (error) {
    return res.status(500).json({ error: "Erro ao buscar dados" });
  }

  return res.json({ product: data });
});

app.post("/products", authMiddleware, async (req, res) => {
  const user = req.user.id;
  const { name, price } = req.body;

  const { error } = await supabase
    .from("products")
    .insert([{ name, price, user_id: user }]);

  if (error) {
    return res.status(500).json({ error: "Erro ao inserir dados" });
  }

  return res.status(201).json({ message: "Produto criado com sucesso" });
});

app.put("/products/:id", authMiddleware, async (req, res) => {
  const user = req.user.id;
  const { id } = req.params;
  const { name, price } = req.body;

  const { error } = await supabase
    .from("products")
    .update({ name, price })
    .eq("id", id)
    .eq("user_id", user);

  if (error) {
    return res.status(500).json({ error: "Erro ao atualizar" });
  }

  return res.json({ message: "Produto atualizado" });
});

app.delete("/products/:id", authMiddleware, async (req, res) => {
  const user = req.user.id;
  const { id } = req.params;

  const { error } = await supabase
    .from("products")
    .delete()
    .eq("id", id)
    .eq("user_id", user);

  if (error) {
    return res.status(500).json({ error: "Erro ao deletar" });
  }

  return res.json({ message: "Produto deletado" });
});

app.listen(port, () => {
  console.log(`Servidor rodando na porta ${port}`);
});
