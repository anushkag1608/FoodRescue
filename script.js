
// ==========================================
// 1. BACKEND API AND SESSION
// ==========================================

const API_URL = window.FOODRESCUE_API_BASE;

const token = sessionStorage.getItem("foodRescueToken");

let user = null;

try {
    user = JSON.parse(
        sessionStorage.getItem("foodRescueUser")
    );
} catch (error) {
    user = null;
}

const requiredRole = document.body.dataset.role;


// ==========================================
// 2. LOGOUT AND SESSION PROTECTION
// ==========================================

function logout() {
    sessionStorage.removeItem("foodRescueToken");
    sessionStorage.removeItem("foodRescueUser");
    localStorage.removeItem("foodRescueUser");

    window.location.replace("login.html");
}

function sessionIsValid() {
    if (!token || !user) {
        return false;
    }

    if (sessionStorage.getItem("foodRescueToken") !== token) {
        return false;
    }

    try {
        const encoded = token.split(".")[1];

        const payload = JSON.parse(
            atob(
                encoded.replace(/-/g, "+")
                       .replace(/_/g, "/")
            )
        );

        return payload.exp * 1000 > Date.now();

    } catch (error) {
        return false;
    }
}

function protectDashboard() {
    if (!sessionIsValid()) {
        logout();
        return false;
    }

    if (user.role !== requiredRole) {
        alert("You cannot access this dashboard.");

        const dashboards = {
            restaurant: "restaurant.html",
            ngo: "ngo.html",
            volunteer: "volunteer.html"
        };

        if (dashboards[user.role]) {
            window.location.replace(dashboards[user.role]);
        } else {
            logout();
        }

        return false;
    }

    return true;
}


// ==========================================
// 3. API REQUEST FUNCTION
// ==========================================

async function apiRequest(endpoint, method = "GET", body) {
    const options = {
        method: method,
        headers: {
            "Content-Type": "application/json",
            "Authorization": "Bearer " + token
        }
    };

    if (body !== undefined) {
        options.body = JSON.stringify(body);
    }

    const response = await fetch(
        API_URL + endpoint,
        options
    );

    if (response.status === 401) {
        alert("Your session has expired. Please log in again.");
        logout();
        throw new Error("Session expired.");
    }

    const data = await response.json();

    if (!response.ok || data.success === false) {
        throw new Error(
            data.message || "Something went wrong."
        );
    }

    return data;
}


// ==========================================
// 4. COMMON DISPLAY FUNCTIONS
// ==========================================

function showMessage(container, message) {
    container.innerHTML = "";

    const paragraph = document.createElement("p");
    paragraph.textContent = message;

    container.appendChild(paragraph);
}

function addText(container, text, tag = "p") {
    const element = document.createElement(tag);
    element.textContent = text;

    container.appendChild(element);
}

function formatDate(value) {
    if (!value) {
        return "Not specified";
    }

    const date = new Date(value);

    if (isNaN(date.getTime())) {
        return value;
    }

    return date.toLocaleString("en-IN");
}

function createFoodCard(food) {
    const card = document.createElement("div");
    card.className = "food-card";

    addText(
        card,
        food.food_name || "Food Donation",
        "h3"
    );

    addText(card, "Meals: " + food.quantity);

    addText(
        card,
        "Available until: " + formatDate(food.expiry_time)
    );

    addText(
        card,
        "Location: " + food.pickup_location
    );

    if (food.description) {
        addText(card, food.description);
    }

    if (food.restaurant_name) {
        addText(
            card,
            "Restaurant: " + food.restaurant_name
        );
    }

    if (food.ngo_name) {
        addText(card, "NGO: " + food.ngo_name);
    }

    return card;
}

function addActionButton(card, label, action) {
    const button = document.createElement("button");

    button.type = "button";
    button.textContent = label;

    button.addEventListener("click", async function() {
        button.disabled = true;

        try {
            await action();
        } catch (error) {
            alert(error.message);
        } finally {
            button.disabled = false;
        }
    });

    card.appendChild(button);
}


// ==========================================
// 5. PICKUP NAVIGATION
// ==========================================

function addDirectionsButton(card, location) {
    if (!location || !location.trim()) {
        return;
    }

    const button = document.createElement("button");

    button.type = "button";
    button.textContent = "📍 Get Directions";

    button.style.backgroundColor = "#1976D2";
    button.style.color = "white";
    button.style.marginTop = "10px";
    button.style.marginBottom = "10px";

    button.addEventListener("click", function() {
        const mapsURL =
            "https://www.google.com/maps/dir/?api=1" +
            "&destination=" +
            encodeURIComponent(location);

        window.open(
            mapsURL,
            "_blank",
            "noopener,noreferrer"
        );
    });

    card.appendChild(button);
}


// ==========================================
// 6. RESTAURANT DASHBOARD
// ==========================================

async function renderRestaurantFood() {
    const foodList = document.getElementById("foodList");

    if (!foodList) {
        return;
    }

    try {
        const data = await apiRequest("/food/my-listings");

        foodList.innerHTML = "";

        if (data.listings.length === 0) {
            showMessage(
                foodList,
                "You haven't posted any food yet."
            );
            return;
        }

        data.listings.forEach(function(food) {
            const card = createFoodCard(food);

            addText(card, "Status: " + food.status);

            foodList.appendChild(card);
        });

    } catch (error) {
        showMessage(foodList, error.message);
    }
}

function setupRestaurantForm() {
    const foodForm = document.getElementById("foodForm");

    if (!foodForm) {
        return;
    }

    foodForm.addEventListener("submit", async function(event) {
        event.preventDefault();

        const button = foodForm.querySelector('button[type="submit"]');
        button.disabled = true;

        const expiry = new Date(
            document.getElementById("availableUntil").value
        );

        if (
            isNaN(expiry.getTime()) ||
            expiry.getTime() <= Date.now()
        ) {
            alert("Please select a future expiry date and time.");
            button.disabled = false;
            return;
        }

        const food = {
            food_name:
                document.getElementById("foodName").value.trim(),

            quantity:
                Number(document.getElementById("quantity").value),

            expiry_time:
                expiry.toISOString(),

            pickup_location:
                document.getElementById("location").value.trim(),

            description:
                [document.getElementById("category")?.value ? "Category: " + document.getElementById("category").value : "", document.getElementById("description").value.trim()].filter(Boolean).join("\n")
        };

        try {
            await apiRequest("/food", "POST", food);

            alert("Food posted successfully!");

            foodForm.reset();

            await renderRestaurantFood();

        } catch (error) {
            alert(error.message);
        } finally {
            button.disabled = false;
        }
    });
}


// ==========================================
// 7. NGO DASHBOARD - AVAILABLE FOOD
// ==========================================

async function renderNGOFood() {
    const container = document.getElementById("ngoFoodList");

    if (!container) {
        return;
    }

    try {
        const data = await apiRequest("/food");

        container.innerHTML = "";

        if (data.listings.length === 0) {
            showMessage(
                container,
                "No food is currently available."
            );
            return;
        }

        data.listings.forEach(function(food) {
            const card = createFoodCard(food);

            addActionButton(
                card,
                "Claim Food",
                async function() {
                    await apiRequest(
                        "/claims/" + food.food_id,
                        "POST"
                    );

                    alert("Food claimed successfully!");

                    await renderNGOFood();
                    await renderNGOClaims();
                }
            );

            container.appendChild(card);
        });

    } catch (error) {
        showMessage(container, error.message);
    }
}


// ==========================================
// 8. NGO DASHBOARD - MY CLAIMS
// ==========================================

async function renderNGOClaims() {
    const container = document.getElementById("ngoClaimsList");

    if (!container) {
        return;
    }

    try {
        const data = await apiRequest("/claims/my-claims");

        container.innerHTML = "";

        if (data.claims.length === 0) {
            showMessage(
                container,
                "You haven't claimed any food yet."
            );
            return;
        }

        data.claims.forEach(function(food) {
            const card = createFoodCard(food);

            addText(
                card,
                "Claim status: " + food.claim_status
            );

            addText(
                card,
                "Food status: " + food.food_status
            );

            container.appendChild(card);
        });

    } catch (error) {
        showMessage(container, error.message);
    }
}


// ==========================================
// 9. VOLUNTEER - AVAILABLE PICKUPS
// ==========================================

async function renderVolunteerPickups() {
    const container = document.getElementById(
        "volunteerPickupList"
    );

    if (!container) {
        return;
    }

    try {
        const data = await apiRequest("/pickups/available");

        container.innerHTML = "";

        if (data.pickups.length === 0) {
            showMessage(
                container,
                "No pickups are currently available."
            );
            return;
        }

        data.pickups.forEach(function(food) {
            const card = createFoodCard(food);

            addActionButton(
                card,
                "Accept Pickup",
                async function() {
                    await apiRequest(
                        "/pickups/accept/" + food.claim_id,
                        "POST"
                    );

                    alert("Pickup accepted successfully!");

                    await renderVolunteerPickups();
                    await renderMyPickups();
                }
            );

            container.appendChild(card);
        });

    } catch (error) {
        showMessage(container, error.message);
    }
}


// ==========================================
// 10. VOLUNTEER - MY PICKUPS
// ==========================================

async function renderMyPickups() {
    const container = document.getElementById("myPickupList");

    if (!container) {
        return;
    }

    try {
        const data = await apiRequest("/pickups/my-pickups");

        container.innerHTML = "";

        if (data.pickups.length === 0) {
            showMessage(
                container,
                "You haven't accepted any pickups yet."
            );
            return;
        }

        data.pickups.forEach(function(food) {
            const card = createFoodCard(food);

            addText(
                card,
                "Pickup status: " + food.pickup_status
            );

            if (food.pickup_status === "pending") {

                addDirectionsButton(
                    card,
                    food.pickup_location
                );

                addActionButton(
                    card,
                    "Confirm Pickup",
                    async function() {
                        await apiRequest(
                            "/pickups/" +
                            food.pickup_id +
                            "/status",
                            "PATCH",
                            { status: "picked_up" }
                        );

                        alert("Food collection confirmed!");

                        await renderMyPickups();
                    }
                );
            }

            if (food.pickup_status === "picked_up") {
                addActionButton(
                    card,
                    "Confirm Delivery",
                    async function() {
                        await apiRequest(
                            "/pickups/" +
                            food.pickup_id +
                            "/status",
                            "PATCH",
                            { status: "delivered" }
                        );

                        alert("Food delivered successfully!");

                        await renderMyPickups();
                    }
                );
            }

            if (food.pickup_status === "delivered") {
                addText(card, "✅ Delivery completed");
            }

            container.appendChild(card);
        });

    } catch (error) {
        showMessage(container, error.message);
    }
}


// ==========================================
// 11. INITIALISE DASHBOARD
// ==========================================

function initialiseDashboard() {
    if (!requiredRole) {
        return;
    }

    if (!protectDashboard()) {
        return;
    }

    const logoutBtn = document.getElementById("logoutBtn");

    if (logoutBtn) {
        logoutBtn.addEventListener("click", function(event) {
            event.preventDefault();
            logout();
        });
    }

    window.addEventListener("pageshow", protectDashboard);

    if (requiredRole === "restaurant") {
        setupRestaurantForm();
        renderRestaurantFood();
    }

    if (requiredRole === "ngo") {
        renderNGOFood();
        renderNGOClaims();
    }

    if (requiredRole === "volunteer") {
        renderVolunteerPickups();
        renderMyPickups();
    }
}

initialiseDashboard();
