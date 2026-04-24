Parse.initialize("y8ycRtyAGw9F4JOM7egEVn6HkV25Fe7FvRN2sRJz", "WLwV0PsRsYskeUBIAYebWqULpyHqgwuBLklu84o1");
Parse.serverURL = "https://parseapi.back4app.com";

function isGuest() {
    return localStorage.getItem("guestMode") === "true";
}

function requireLoggedIn() {
    if (!Parse.User.current() && !isGuest()) {
        window.location = "login.html";
    }
}

function requireAccount() {
    if (!Parse.User.current()) {
        alert("You must be logged in to use this feature.");
        window.location = "login.html";
    }
}

async function signup() {
    const user = new Parse.User();
    user.set("username", document.getElementById("username").value);
    user.set("password", document.getElementById("password").value);
    user.set("email", document.getElementById("email").value);

    try {
        await user.signUp();
        localStorage.removeItem("guestMode");
        window.location = "search.html";
    } catch {
        alert("Signup failed");
    }
}

async function login() {
    try {
        await Parse.User.logIn(
            document.getElementById("username").value,
            document.getElementById("password").value
        );
        localStorage.removeItem("guestMode");
        window.location = "search.html";
    } catch {
        alert("Login failed");
    }
}

function continueAsGuest() {
    localStorage.setItem("guestMode", "true");
    window.location = "search.html";
}

async function logout() {
    localStorage.removeItem("guestMode");
    await Parse.User.logOut();
    window.location = "login.html";
}

function setupSearchPage() {
    requireLoggedIn();

    if (isGuest()) {
        document.getElementById("guestMessage").classList.remove("hidden");
        document.getElementById("favoritesNav").classList.add("hidden");
        document.getElementById("createNav").classList.add("hidden");
        document.getElementById("createdNav").classList.add("hidden");
    }
}

async function search() {
    const q = document.getElementById("query").value.trim();
    const list = document.getElementById("results");
    list.innerHTML = "";

    if (!q) {
        list.innerHTML = `<p class="empty">Please enter a recipe name.</p>`;
        return;
    }

    const mealRes = await fetch(`https://www.themealdb.com/api/json/v1/1/search.php?s=${encodeURIComponent(q)}`);
    const mealData = await mealRes.json();

    if (mealData.meals) {
        mealData.meals.forEach(m => {
            const card = document.createElement("article");
            card.className = "recipe-card";
            card.innerHTML = `
                <img src="${m.strMealThumb}" alt="${m.strMeal}">
                <div>
                    <p class="tag">TheMealDB</p>
                    <h3>${m.strMeal}</h3>
                    <a href="recipe.html?id=${m.idMeal}&source=mealdb" class="card-link">View Recipe</a>
                </div>
            `;
            list.appendChild(card);
        });
    }

    const CustomRecipe = Parse.Object.extend("CustomRecipe");
    const customQuery = new Parse.Query(CustomRecipe);
    customQuery.contains("searchTitle", q.toLowerCase());

    const customResults = await customQuery.find();

    customResults.forEach(recipe => {
        const card = document.createElement("article");
        card.className = "recipe-card";
        card.innerHTML = `
            <img src="${recipe.get("imageURL") || "https://images.unsplash.com/photo-1495521821757-a1efb6729352?auto=format&fit=crop&w=800&q=80"}" alt="${recipe.get("title")}">
            <div>
                <p class="tag">Created Recipe</p>
                <h3>${recipe.get("title")}</h3>
                <p>${recipe.get("description") || ""}</p>
                <a href="recipe.html?id=${recipe.id}&source=custom" class="card-link">View Recipe</a>
            </div>
        `;
        list.appendChild(card);
    });

    if (!list.innerHTML) {
        list.innerHTML = `<p class="empty">No recipes found.</p>`;
    }
}

async function loadRecipe() {
    requireLoggedIn();

    const params = new URLSearchParams(window.location.search);
    const id = params.get("id");
    const source = params.get("source") || "mealdb";

    if (isGuest()) {
        document.getElementById("favoriteBtn").classList.add("hidden");
        document.getElementById("favoritesNav").classList.add("hidden");
        document.getElementById("createNav").classList.add("hidden");
        document.getElementById("createdNav").classList.add("hidden");
    }

    if (source === "custom") {
        const CustomRecipe = Parse.Object.extend("CustomRecipe");
        const query = new Parse.Query(CustomRecipe);
        const recipe = await query.get(id);

        document.getElementById("title").innerText = recipe.get("title");
        document.getElementById("img").src = recipe.get("imageURL") || "https://images.unsplash.com/photo-1495521821757-a1efb6729352?auto=format&fit=crop&w=800&q=80";
        document.getElementById("description").innerText = recipe.get("description") || "";
        document.getElementById("instructions").innerText = recipe.get("instructions") || "";
        document.getElementById("recipeType").innerText = "Created Recipe";

        window.currentMeal = {
            idMeal: recipe.id,
            strMeal: recipe.get("title"),
            strMealThumb: recipe.get("imageURL") || "",
            source: "custom"
        };

        return;
    }

    const res = await fetch(`https://www.themealdb.com/api/json/v1/1/lookup.php?i=${id}`);
    const data = await res.json();
    const meal = data.meals[0];

    document.getElementById("title").innerText = meal.strMeal;
    document.getElementById("img").src = meal.strMealThumb;
    document.getElementById("description").innerText = meal.strCategory ? `${meal.strCategory} recipe` : "";
    document.getElementById("instructions").innerText = meal.strInstructions;
    document.getElementById("recipeType").innerText = "TheMealDB Recipe";

    meal.source = "mealdb";
    window.currentMeal = meal;
}

async function toggleFavorite() {
    if (!Parse.User.current()) {
        alert("Guest users cannot favorite recipes. Please log in first.");
        return;
    }

    const meal = window.currentMeal;
    const query = new Parse.Query("UserFavorite");
    query.equalTo("recipeId", meal.idMeal);
    query.equalTo("user", Parse.User.current());

    const existing = await query.first();

    if (existing) {
        await existing.destroy();
        alert("Removed from favorites");
    } else {
        const Fav = Parse.Object.extend("UserFavorite");
        const fav = new Fav();

        fav.set("recipeId", meal.idMeal);
        fav.set("recipeName", meal.strMeal);
        fav.set("recipeImageURL", meal.strMealThumb);
        fav.set("source", meal.source || "mealdb");
        fav.set("user", Parse.User.current());

        await fav.save();
        alert("Saved to favorites");
    }
}

async function loadFavorites() {
    requireAccount();

    const query = new Parse.Query("UserFavorite");
    query.equalTo("user", Parse.User.current());

    const results = await query.find();
    const list = document.getElementById("favorites");
    list.innerHTML = "";

    if (!results.length) {
        list.innerHTML = `<p class="empty">You have not saved any favorites yet.</p>`;
        return;
    }

    results.forEach(f => {
        const source = f.get("source") || "mealdb";
        const card = document.createElement("article");
        card.className = "recipe-card";
        card.innerHTML = `
            <img src="${f.get("recipeImageURL") || "https://images.unsplash.com/photo-1495521821757-a1efb6729352?auto=format&fit=crop&w=800&q=80"}" alt="${f.get("recipeName")}">
            <div>
                <p class="tag">Favorite</p>
                <h3>${f.get("recipeName")}</h3>
                <a href="recipe.html?id=${f.get("recipeId")}&source=${source}" class="card-link">View Recipe</a>
            </div>
        `;
        list.appendChild(card);
    });
}

function protectCreatePage() {
    requireAccount();
}

async function createRecipe() {
    requireAccount();

    const title = document.getElementById("createdTitle").value.trim();
    const imageURL = document.getElementById("createdImageURL").value.trim();
    const description = document.getElementById("createdDescription").value.trim();
    const ingredients = document.getElementById("createdIngredients").value.trim();
    const instructions = document.getElementById("createdInstructions").value.trim();

    if (!title || !instructions) {
        alert("Please enter at least a recipe name and instructions.");
        return;
    }

    const CustomRecipe = Parse.Object.extend("CustomRecipe");
    const recipe = new CustomRecipe();

    recipe.set("title", title);
    recipe.set("searchTitle", title.toLowerCase());
    recipe.set("imageURL", imageURL);
    recipe.set("description", description);
    recipe.set("ingredients", ingredients);
    recipe.set("instructions", instructions);
    recipe.set("user", Parse.User.current());

    await recipe.save();

    alert("Recipe published");
    window.location = "created.html";
}

async function loadCreatedRecipes() {
    requireAccount();

    const CustomRecipe = Parse.Object.extend("CustomRecipe");
    const query = new Parse.Query(CustomRecipe);
    query.equalTo("user", Parse.User.current());

    const results = await query.find();
    const list = document.getElementById("createdRecipes");
    list.innerHTML = "";

    if (!results.length) {
        list.innerHTML = `<p class="empty">You have not created any recipes yet.</p>`;
        return;
    }

    results.forEach(recipe => {
        const card = document.createElement("article");
        card.className = "recipe-card";
        card.innerHTML = `
            <img src="${recipe.get("imageURL") || "https://images.unsplash.com/photo-1495521821757-a1efb6729352?auto=format&fit=crop&w=800&q=80"}" alt="${recipe.get("title")}">
            <div>
                <p class="tag">Created Recipe</p>
                <h3>${recipe.get("title")}</h3>
                <p>${recipe.get("description") || ""}</p>
                <a href="recipe.html?id=${recipe.id}&source=custom" class="card-link">View Recipe</a>
                <button onclick="deleteCreatedRecipe('${recipe.id}')" class="button danger">Delete</button>
            </div>
        `;
        list.appendChild(card);
    });
}

async function deleteCreatedRecipe(id) {
    requireAccount();

    const CustomRecipe = Parse.Object.extend("CustomRecipe");
    const query = new Parse.Query(CustomRecipe);
    const recipe = await query.get(id);

    await recipe.destroy();
    alert("Recipe deleted");
    loadCreatedRecipes();
}
