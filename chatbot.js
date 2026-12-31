(function () {

    const history = [];

    const API_URL = window.FOODRESCUE_API_BASE + "/ai";

    const toggle = document.getElementById("chatToggle");
    const box = document.getElementById("chatBox");
    const messages = document.getElementById("chatMessages");
    const form = document.getElementById("chatForm");
    const input = document.getElementById("chatInput");

    if (!toggle || !box || !messages || !form || !input) {
        return;
    }

    let busy = false;

    input.maxLength = 1000;

    toggle.addEventListener("click", function () {
        const open = box.classList.toggle("open");
        toggle.setAttribute("aria-expanded", String(open));
        if (open) input.focus();
    });

    function addMessage(text, who) {

        const div = document.createElement("div");

        div.className = "chat-msg " + who;
        div.textContent = text;

        messages.appendChild(div);
        messages.scrollTop = messages.scrollHeight;

        return div;
    }

    addMessage(
        "Hi! Ask me about donations, NGO claims, volunteer pickups, food recognition or impact charts.",
        "bot"
    );

    for (const prompt of box.querySelectorAll("[data-question]")) {
        prompt.addEventListener("click", () => { if (!busy) { input.value = prompt.dataset.question; form.requestSubmit(); } });
    }

    form.addEventListener("submit", async function (event) {

        event.preventDefault();

        if (busy) return;

        const text = input.value.trim();

        if (!text || text.length > 1000) return;

        const token = sessionStorage.getItem("foodRescueToken");

        if (!token) {

            addMessage(
                "Please log in to use the AI assistant.",
                "bot"
            );

            return;
        }

        busy = true;

        input.value = "";
        input.disabled = true;

        addMessage(text, "user");

        history.push({
            role: "user",
            content: text
        });

        const thinking = addMessage("Thinking...", "bot");

        try {

            const res = await fetch(`${API_URL}/chat`, {

                method: "POST",
                signal: AbortSignal.timeout(25000),

                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${token}`
                },

                body: JSON.stringify({
                    messages: history.slice(-9)
                })

            });

            const data = await res.json();

            if (!res.ok) {

                thinking.textContent =
                    data.reply ||
                    data.message ||
                    "AI assistant is unavailable.";

                history.pop();

                return;
            }

            if (typeof data.reply !== "string") {
                throw new Error("Invalid response");
            }

            thinking.textContent = data.reply;

            history.push({
                role: "assistant",
                content: data.reply.slice(0, 1000)
            });

            if (history.length > 10) {
                history.splice(0, history.length - 10);
            }

        } catch (err) {

            thinking.textContent =
                "Unable to connect. Please try again later.";

            history.pop();

        } finally {

            busy = false;
            input.disabled = false;
            input.focus();

            messages.scrollTop = messages.scrollHeight;
        }

    });

})();
