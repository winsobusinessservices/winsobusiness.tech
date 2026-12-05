import app from './app.mjs';

const PORT = Number(process.env.API_PORT || 3001);

app.listen(PORT, () => {
  console.log(`Winso API server listening on http://localhost:${PORT}`);
});
