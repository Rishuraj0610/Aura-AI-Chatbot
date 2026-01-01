document.addEventListener('DOMContentLoaded', () => {
    // DOM Elements
    const promptInput = document.getElementById("prompt");
    const imageButton = document.getElementById("image-button");
    const voiceButton = document.getElementById("voice-button");
    const submitButton = document.getElementById("submit");
    const chatContainer = document.getElementById("chat-container");
    const imageInput = document.getElementById("image-input");
    const imagePreviewContainer = document.getElementById("image-preview-container");
    const imagePreview = document.getElementById("image-preview");
    const removeImageButton = document.getElementById("remove-image");
    const themeToggleButton = document.getElementById("theme-toggle");
    const themeIcon = document.getElementById("theme-icon");
    const welcomeCard = document.getElementById("welcome-card");
    
    // API Configuration
    const API_KEY = "AIzaSyBhotCkDeAqihhKn2uyfL2LePr0xSMngIQ";
    const MODEL_NAME = "gemini-1.5-flash";
    
    // User data object
    let user = {
        message: null,
        file: {
            mimeType: null,
            data: null
        }
    };
    
    // Speech Recognition Setup
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    let recognition = null;
    let isListening = false;
    
    if (SpeechRecognition) {
        recognition = new SpeechRecognition();
        recognition.continuous = false;
        recognition.interimResults = false;
        recognition.lang = 'en-US';
        
        recognition.onresult = (event) => {
            const transcript = event.results[0][0].transcript;
            promptInput.value = transcript;
            user.message = transcript;
            voiceButton.innerHTML = '<i class="fas fa-microphone"></i>';
            voiceButton.classList.remove("recording");
            isListening = false;
        };
        
        recognition.onerror = (event) => {
            console.error("Speech recognition error", event.error);
            voiceButton.innerHTML = '<i class="fas fa-microphone"></i>';
            voiceButton.classList.remove("recording");
            isListening = false;
            addChatBubble("Sorry, I couldn't hear you. Please try again.", false);
        };
    } else {
        voiceButton.style.display = "none";
    }
    
    // Theme Management
    const applyTheme = (theme) => {
        if (theme === 'light') {
            document.body.classList.add('light-mode');
            themeIcon.innerHTML = '<i class="fas fa-moon"></i>';
        } else {
            document.body.classList.remove('light-mode');
            themeIcon.innerHTML = '<i class="fas fa-sun"></i>';
        }
    };
    
    themeToggleButton.addEventListener('click', () => {
        const isLight = document.body.classList.contains('light-mode');
        const newTheme = isLight ? 'dark' : 'light';
        localStorage.setItem('theme', newTheme);
        applyTheme(newTheme);
    });
    
    // Initialize theme
    const savedTheme = localStorage.getItem('theme') || 'dark';
    applyTheme(savedTheme);
    
    // Voice Input Handler
    voiceButton.addEventListener('click', () => {
        if (!recognition) return;
        
        if (isListening) {
            recognition.stop();
            voiceButton.innerHTML = '<i class="fas fa-microphone"></i>';
            voiceButton.classList.remove("recording");
            isListening = false;
        } else {
            try {
                recognition.start();
                voiceButton.innerHTML = '<i class="fas fa-circle"></i>';
                voiceButton.classList.add("recording");
                isListening = true;
            } catch (error) {
                console.error("Speech recognition start failed", error);
            }
        }
    });
    
    // Add Chat Bubble Function
    const addChatBubble = (message, isUser, isLoading = false, imageSrc = null) => {
        // Hide welcome card after first message
        if (welcomeCard.style.display !== 'none') {
            welcomeCard.style.display = 'none';
        }
        
        const bubbleContainer = document.createElement("div");
        bubbleContainer.classList.add("chat-bubble-container");
        
        const avatarClass = isUser ? "user-avatar" : "ai-avatar";
        const bubbleClass = isUser ? "user-bubble" : "ai-bubble";
        bubbleContainer.classList.add(bubbleClass);
        
        let bubbleContent = '';
        
        if (isLoading) {
            bubbleContent = `
                <div class="avatar ${avatarClass}">${isUser ? '<i class="fas fa-user"></i>' : '<i class="fas fa-robot"></i>'}</div>
                <div class="chat-bubble" id="loading-bubble">
                    <div class="loading-dots">
                        <div class="dot1"></div>
                        <div class="dot2"></div>
                        <div class="dot3"></div>
                    </div>
                </div>
            `;
        } else {
            bubbleContent = `
                <div class="avatar ${avatarClass}">${isUser ? '<i class="fas fa-user"></i>' : '<i class="fas fa-robot"></i>'}</div>
                <div class="chat-bubble">
                    ${imageSrc ? `<img src="${imageSrc}" alt="Uploaded image">` : ''}
                    <p>${message}</p>
                </div>
            `;
        }
        
        bubbleContainer.innerHTML = bubbleContent;
        chatContainer.appendChild(bubbleContainer);
        chatContainer.scrollTop = chatContainer.scrollHeight;
    };
    
    // Generate AI Response
    const generateResponse = async () => {
        const loadingBubble = document.getElementById('loading-bubble');
        
        if (!API_KEY) {
            if (loadingBubble) {
                loadingBubble.innerHTML = `<p style="color: ${getComputedStyle(document.documentElement).getPropertyValue('--error')};">Error: API Key is missing. Please add your API key.</p>`;
            }
            return;
        }
        
        const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL_NAME}:generateContent?key=${API_KEY}`;
        
        let parts = [];
        
        if (user.message) {
            parts.push({ text: user.message });
        }
        
        if (user.file.data) {
            parts.push({
                inline_data: {
                    mime_type: user.file.mimeType,
                    data: user.file.data.split(',')[1]
                }
            });
        }
        
        const requestBody = { 
            contents: [{ 
                role: "user",
                parts: parts 
            }] 
        };
        
        try {
            const response = await fetch(apiUrl, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(requestBody)
            });
            
            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.error?.message || `HTTP error! status: ${response.status}`);
            }
            
            const data = await response.json();
            const aiResponse = data?.candidates?.[0]?.content?.parts?.[0]?.text || 
                              "Sorry, I couldn't generate a response. Please try again.";
            
            if (loadingBubble) {
                loadingBubble.innerHTML = `<p>${formatResponse(aiResponse)}</p>`;
                loadingBubble.removeAttribute('id');
            }
        } catch (error) {
            console.error("Error generating response:", error);
            if (loadingBubble) {
                loadingBubble.innerHTML = `<p style="color: ${getComputedStyle(document.documentElement).getPropertyValue('--error')};">Error: ${error.message}</p>`;
                loadingBubble.removeAttribute('id');
            }
        } finally {
            resetUserInput();
        }
    };
    
    // Format AI response with basic markdown support
    const formatResponse = (text) => {
        return text
            .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>') // Bold
            .replace(/\*(.*?)\*/g, '<em>$1</em>') // Italic
            .replace(/\n/g, '<br>'); // Line breaks
    };
    
    // Handle Chat Submission
    const handleChat = () => {
        const message = promptInput.value.trim();
        if (!message && !user.file.data) return;
        
        user.message = message;
        addChatBubble(user.message, true, false, user.file.data);
        promptInput.value = "";
        
        addChatBubble("", false, true);
        
        setTimeout(generateResponse, 600);
    };
    
    // Reset User Input
    const resetUserInput = () => {
        user = { message: null, file: { mimeType: null, data: null } };
        imageInput.value = '';
        imagePreviewContainer.style.display = 'none';
    };
    
    // Event Listeners
    submitButton.addEventListener("click", handleChat);
    
    promptInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            handleChat();
        }
    });
    
    imageButton.addEventListener("click", () => imageInput.click());
    
    imageInput.addEventListener("change", (e) => {
        const file = e.target.files[0];
        if (!file) return;
        
        // Check if file is an image
        if (!file.type.match('image.*')) {
            addChatBubble("Please upload an image file (JPEG, PNG, etc.)", false);
            return;
        }
        
        const reader = new FileReader();
        reader.onload = (event) => {
            user.file.mimeType = file.type;
            user.file.data = event.target.result;
            imagePreview.src = event.target.result;
            imagePreviewContainer.style.display = 'block';
        };
        reader.readAsDataURL(file);
    });
    
    removeImageButton.addEventListener("click", resetUserInput);
    
    // Initialize with welcome message if no messages
    if (chatContainer.children.length <= 1) {
        welcomeCard.style.display = 'block';
    }
});