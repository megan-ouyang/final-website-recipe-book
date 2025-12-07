const API_URL = 'https://tasty.p.rapidapi.com/recipes/list';
const API_KEY = 'ba84d6773bmsh69a4ab85235b042p10b700jsn50be70788e54'; 
const API_HOST = 'tasty.p.rapidapi.com';

const searchInput = document.getElementById('ingredient-search');
const searchBtn = document.getElementById('search-btn');
const loading = document.getElementById('loading');
const errorMessage = document.getElementById('error-message');
const resultsSection = document.getElementById('results-section');
const recipeCardsContainer = document.getElementById('recipe-cards');
const savedRecipesContainer = document.getElementById('saved-recipes');
const recipeModal = document.getElementById('recipe-modal');
const modalBody = document.getElementById('modal-body');
const closeModalBtn = document.querySelector('.close-modal');
const clearSavedBtn = document.getElementById('clear-saved-btn');

let savedRecipes = [];
let currentRecipes = [];
let displayedCount = 0;
const RECIPES_PER_LOAD = 9;

document.addEventListener('DOMContentLoaded', () => {
    loadSavedRecipes();
    setupEventListeners();
});

function setupEventListeners() {
    searchBtn.addEventListener('click', handleSearch);
    searchInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            handleSearch();
        }
    });
    closeModalBtn.addEventListener('click', closeModal);
    recipeModal.addEventListener('click', (e) => {
        if (e.target === recipeModal) {
            closeModal();
        }
    });
    clearSavedBtn.addEventListener('click', clearAllSavedRecipes);
}

async function handleSearch() {
    const query = searchInput.value.trim();
    
    if (!query) {
        showError('Please enter an ingredient to search');
        return;
    }

    showLoading();
    hideError();
    
    try {
        const recipes = await searchRecipes(query);
        displayRecipes(recipes);
    } catch (error) {
        console.error('Search error:', error);
        showError('Failed to fetch recipes. Please check your API key and try again.');
        hideLoading();
    }
}

async function searchRecipes(query) {
    const url = `https://tasty.p.rapidapi.com/recipes/list?from=0&size=20&q=${encodeURIComponent(query)}`;
    
    console.log('Fetching from:', url); 
    
    const response = await fetch(url, {
        method: 'GET',
        headers: {
            'X-RapidAPI-Key': API_KEY,
            'X-RapidAPI-Host': API_HOST
        }
    });

    console.log('Response status:', response.status); 

    if (!response.ok) {
        throw new Error(`API request failed with status: ${response.status}`);
    }

    const data = await response.json();
    console.log('API Response:', data); 
    
    hideLoading();
    
    if (!data.results || data.results.length === 0) {
        showError('No recipes found. Try different ingredients!');
        return [];
    }

    currentRecipes = data.results;
    return data.results;
}

function displayRecipes(recipes) {
    recipeCardsContainer.innerHTML = '';
    displayedCount = 0;
    
    if (recipes.length === 0) {
        resultsSection.classList.add('hidden');
        return;
    }

    resultsSection.classList.remove('hidden');
    loadMoreRecipes();
}

function loadMoreRecipes() {
    const recipesToShow = currentRecipes.slice(displayedCount, displayedCount + RECIPES_PER_LOAD);
    
    recipesToShow.forEach((recipe, index) => {
        const card = createRecipeCard(recipe, displayedCount + index);
        recipeCardsContainer.appendChild(card);
    });
    
    displayedCount += recipesToShow.length;
    
    updateLoadMoreButton();
}

function updateLoadMoreButton() {
    let loadMoreBtn = document.getElementById('load-more-btn');
    
    if (!loadMoreBtn) {
        loadMoreBtn = document.createElement('button');
        loadMoreBtn.id = 'load-more-btn';
        loadMoreBtn.className = 'load-more-btn';
        loadMoreBtn.textContent = 'Load More Recipes';
        loadMoreBtn.addEventListener('click', loadMoreRecipes);
        recipeCardsContainer.parentElement.appendChild(loadMoreBtn);
    }
    
    if (displayedCount >= currentRecipes.length) {
        loadMoreBtn.classList.add('hidden');
    } else {
        loadMoreBtn.classList.remove('hidden');
    }
}

function createRecipeCard(recipe, index) {
    const card = document.createElement('div');
    card.className = 'recipe-card';
    card.dataset.recipeIndex = index;
    
    const imageUrl = recipe.thumbnail_url || recipe.beauty_url || 'https://via.placeholder.com/300x200?text=Recipe';
    const recipeName = recipe.name || 'Unnamed Recipe';
    const description = recipe.description || 'Click to see more details about this delicious recipe!';
    const isSaved = savedRecipes.some(r => r.id === recipe.id);

    card.innerHTML = `
        <button class="save-btn ${isSaved ? 'saved' : ''}" data-recipe-id="${recipe.id}">
            ${isSaved ? '❤️' : '🤍'}
        </button>
        <img src="${imageUrl}" alt="${recipeName}" onerror="this.src='https://via.placeholder.com/300x200?text=Recipe'">
        <div class="recipe-card-content">
            <h3>${recipeName}</h3>
            <p>${description.substring(0, 100)}${description.length > 100 ? '...' : ''}</p>
        </div>
    `;

    const saveBtn = card.querySelector('.save-btn');
    saveBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        toggleSaveRecipe(recipe);
    });

    card.addEventListener('click', () => {
        openRecipeModal(recipe);
    });

    return card;
}

function openRecipeModal(recipe) {
    const imageUrl = recipe.thumbnail_url || recipe.beauty_url || 'https://via.placeholder.com/600x400?text=Recipe';
    const recipeName = recipe.name || 'Unnamed Recipe';
    const description = recipe.description || 'No description available.';
    
    let ingredientsHTML = '';
    let hasIngredients = false;
    
    if (recipe.sections && recipe.sections.length > 0) {
        const allComponents = [];
        recipe.sections.forEach(section => {
            if (section.components && section.components.length > 0) {
                section.components.forEach(component => {
                    const ingredientText = component.raw_text || 
                                         component.ingredient?.display_singular || 
                                         component.ingredient?.name ||
                                         (component.measurements && component.measurements[0] ? 
                                          `${component.measurements[0].quantity || ''} ${component.measurements[0].unit?.name || ''} ${component.ingredient?.name || ''}`.trim() : 
                                          null);
                    
                    if (ingredientText && ingredientText !== 'n/a') {
                        allComponents.push(ingredientText);
                    }
                });
            }
        });
        
        if (allComponents.length > 0) {
            hasIngredients = true;
            ingredientsHTML = '<ul>';
            allComponents.forEach(ingredient => {
                ingredientsHTML += `<li>${ingredient}</li>`;
            });
            ingredientsHTML += '</ul>';
        }
    }

    let instructionsHTML = '';
    let hasInstructions = false;
    
    if (recipe.instructions && recipe.instructions.length > 0) {
        const validInstructions = recipe.instructions.filter(instruction => 
            instruction.display_text && instruction.display_text.trim() !== ''
        );
        
        if (validInstructions.length > 0) {
            hasInstructions = true;
            instructionsHTML = '<ol>';
            validInstructions.forEach(instruction => {
                instructionsHTML += `<li>${instruction.display_text}</li>`;
            });
            instructionsHTML += '</ol>';
        }
    }

    let modalContent = `
        <img src="${imageUrl}" alt="${recipeName}" onerror="this.src='https://via.placeholder.com/600x400?text=Recipe'">
        <h2>${recipeName}</h2>
        <p>${description}</p>
    `;

    if (hasIngredients) {
        modalContent += `
            <h3>Ingredients</h3>
            ${ingredientsHTML}
        `;
    }

    if (hasInstructions) {
        modalContent += `
            <h3>Instructions</h3>
            ${instructionsHTML}
        `;
    }

    if (!hasIngredients || !hasInstructions) {
        const recipeUrl = recipe.canonical_id 
            ? `https://tasty.co/recipe/${recipe.canonical_id}`
            : recipe.original_video_url || '#';
        
        modalContent += `
            <div class="recipe-link-box">
                <p><em>Some recipe details are not available in preview.</em></p>
                ${recipeUrl !== '#' ? `<a href="${recipeUrl}" target="_blank" class="view-full-recipe-btn">View Full Recipe on Tasty →</a>` : ''}
            </div>
        `;
    }

    modalBody.innerHTML = modalContent;
    recipeModal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
}

function closeModal() {
    recipeModal.classList.add('hidden');
    document.body.style.overflow = 'auto';
}

function toggleSaveRecipe(recipe) {
    const existingIndex = savedRecipes.findIndex(r => r.id === recipe.id);
    
    if (existingIndex > -1) {
        savedRecipes.splice(existingIndex, 1);
    } else {
        const recipeToSave = {
            id: recipe.id,
            name: recipe.name,
            thumbnail_url: recipe.thumbnail_url || recipe.beauty_url,
            description: recipe.description || 'No description available',
            sections: recipe.sections,
            instructions: recipe.instructions
        };
        savedRecipes.push(recipeToSave);
    }
    
    saveSavedRecipes();
    updateSavedRecipesDisplay();
    updateAllSaveButtons();
}

function updateAllSaveButtons() {
    document.querySelectorAll('.recipe-card .save-btn').forEach(btn => {
        const recipeId = parseInt(btn.dataset.recipeId);
        const isSaved = savedRecipes.some(r => r.id === recipeId);
        btn.textContent = isSaved ? '❤️' : '🤍';
        btn.classList.toggle('saved', isSaved);
    });
}

function updateSavedRecipesDisplay() {
    if (savedRecipes.length === 0) {
        savedRecipesContainer.innerHTML = '<p class="empty-state">Fill this space with your favourite recipes</p>';
        clearSavedBtn.classList.add('hidden');
        return;
    }

    clearSavedBtn.classList.remove('hidden');
    savedRecipesContainer.innerHTML = '';

    savedRecipes.forEach(recipe => {
        const card = createSavedRecipeCard(recipe);
        savedRecipesContainer.appendChild(card);
    });
}

function createSavedRecipeCard(recipe) {
    const card = document.createElement('div');
    card.className = 'recipe-card';
    
    card.innerHTML = `
        <button class="save-btn saved" data-recipe-id="${recipe.id}">
            ❤️
        </button>
        <img src="${recipe.thumbnail_url}" alt="${recipe.name}" onerror="this.src='https://via.placeholder.com/300x200?text=Recipe'">
        <div class="recipe-card-content">
            <h3>${recipe.name}</h3>
            <p>${recipe.description.substring(0, 100)}${recipe.description.length > 100 ? '...' : ''}</p>
        </div>
    `;

    const saveBtn = card.querySelector('.save-btn');
    saveBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        removeSavedRecipe(recipe.id);
    });

    card.addEventListener('click', () => {
        openRecipeModal(recipe);
    });

    return card;
}

function removeSavedRecipe(recipeId) {
    const index = savedRecipes.findIndex(r => r.id === recipeId);
    if (index > -1) {
        savedRecipes.splice(index, 1);
        saveSavedRecipes();
        updateSavedRecipesDisplay();
        updateAllSaveButtons();
    }
}

function clearAllSavedRecipes() {
    if (confirm('Are you sure you want to clear all saved recipes?')) {
        savedRecipes = [];
        saveSavedRecipes();
        updateSavedRecipesDisplay();
        updateAllSaveButtons();
    }
}

function saveSavedRecipes() {
    try {
        localStorage.setItem('savedRecipes', JSON.stringify(savedRecipes));
    } catch (error) {
        console.error('Error saving recipes:', error);
    }
}

function loadSavedRecipes() {
    try {
        const saved = localStorage.getItem('savedRecipes');
        if (saved) {
            savedRecipes = JSON.parse(saved);
            updateSavedRecipesDisplay();
        }
    } catch (error) {
        console.error('Error loading saved recipes:', error);
        savedRecipes = [];
    }
}

function showLoading() {
    loading.classList.remove('hidden');
    resultsSection.classList.add('hidden');
}

function hideLoading() {
    loading.classList.add('hidden');
}

function showError(message) {
    errorMessage.textContent = message;
    errorMessage.classList.remove('hidden');
}

function hideError() {
    errorMessage.classList.add('hidden');
}