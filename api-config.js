// Use the local server during VS Code Live Server testing; deployed Pages use Render.
(function () {
    const local = ["localhost","127.0.0.1","[::1]"].includes(location.hostname);
    window.FOODRESCUE_API_BASE = local
        ? "http://localhost:5000/api"
        : "https://foodrescue-vl2q.onrender.com/api";
})();
