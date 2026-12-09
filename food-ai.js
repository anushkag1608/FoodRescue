(function () {

    const photo = document.getElementById("foodPhoto");
    const button = document.getElementById("analyzeFoodBtn");
    const status = document.getElementById("aiStatus");
    const foodName = document.getElementById("foodName");
    const category = document.getElementById("category");

    if (!photo || !button || !status ||
        !foodName || !category) return;

    const API_URL =
        "https://foodrescue-vl2q.onrender.com/api/ai/analyze-image";

    button.addEventListener("click", async function () {

        const file = photo.files[0];

        if (!file) {
            status.textContent = "Please select a food photo.";
            return;
        }

        if (file.size > 2.5 * 1024 * 1024) {
            status.textContent = "Please select an image under 2.5 MB.";
            return;
        }

        const allowedTypes = [
            "image/jpeg",
            "image/png",
            "image/webp"
        ];

        if (!allowedTypes.includes(file.type)) {
            status.textContent = "Please select a JPG, PNG or WebP image.";
            return;
        }

        const token = sessionStorage.getItem("foodRescueToken");

        if (!token) {
            status.textContent = "Please log in again.";
            return;
        }

        button.disabled = true;
        status.textContent = "Analyzing food image...";

        try {

            const image = await new Promise((resolve, reject) => {

                const reader = new FileReader();

                reader.onload = () => {
                    resolve(reader.result.split(",")[1]);
                };

                reader.onerror = reject;

                reader.readAsDataURL(file);

            });

            const response = await fetch(API_URL, {

                method: "POST",

                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${token}`
                },

                body: JSON.stringify({
                    image: image,
                    mediaType: file.type
                })

            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.message || "Image analysis failed."
                );
            }

            if (data.name && data.name !== "Unknown") {
                foodName.value = data.name;
            }

            category.value = data.category || "Other";

            status.textContent =
                "AI suggestion ready! Please verify the name and category.";

        } catch (error) {

            status.textContent =
                "Unable to analyze image. Please enter food details manually.";

        } finally {

            button.disabled = false;

        }

    });

})();
