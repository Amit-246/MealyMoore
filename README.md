# MealyMoore Studio

An interactive web-based simulator for **Mealy and Moore Finite State Machines**, designed to help students understand, build, visualize, and convert finite-state machines.

## 🚀 Live Demo

**[Open MealyMoore Studio](https://mealymoore-yd0g.onrender.com)**

## 📌 About the Project

MealyMoore Studio is an educational tool developed to simplify the conversion between Mealy Machines and Moore Machines.

Instead of performing conversions manually, users can build or explore finite-state machines, convert them, visualize the resulting state diagrams, and understand the conversion process through a guided walkthrough.

The project focuses on making Automata Theory concepts easier to understand through interactive visualization.

## ✨ Features

- **Machine Builder:** Create and configure Mealy and Moore machines.
- **Mealy-to-Moore Conversion:** Convert Mealy machines into equivalent Moore machines using state generation and state splitting.
- **Moore-to-Mealy Conversion:** Convert Moore machines into equivalent Mealy machines by transferring state outputs to transitions.
- **Interactive Visualization:** View machine states and transitions through interactive diagrams.
- **Guided Walkthrough:** Understand conversion procedures step by step.
- **Execution Trace:** Follow the conversion process and observe intermediate steps.
- **Transition Tables:** View the original and converted machine transition tables.
- **JSON Support:** Import and export machine definitions using JSON.
- **Sample Machines:** Explore example machines to understand different conversion scenarios.
- **Responsive Interface:** Use the simulator across different screen sizes.

## 🛠️ Technology Stack

| Technology | Purpose |
|---|---|
| React.js | Building the interactive user interface |
| JavaScript | Implementing conversion algorithms and application logic |
| HTML5 | Web application structure |
| CSS3 | Styling and responsive design |
| Vite | Development server and production build |
| React Flow (`@xyflow/react`) | Interactive state diagrams |
| Dagre | Automatic graph layout |
| Lucide React | Icons |
| JSON | Machine data representation and import/export |

## ⚙️ Conversion Logic

### 1. Mealy Machine to Moore Machine

In a Mealy Machine, output depends on the current state and input.

In a Moore Machine, output depends only on the current state.

The conversion process involves:

1. Analyzing the original Mealy machine.
2. Identifying destination states reached with different outputs.
3. Splitting states when different output values require separate Moore states.
4. Generating the required Moore states.
5. Constructing the new transition table.
6. Generating the converted machine diagram.

### 2. Moore Machine to Mealy Machine

In this conversion, the original states and transitions are preserved.

The output of the destination state is assigned to the corresponding transition.

**Conversion rule:**

`Mealy Output = Output of Destination State`

This moves output information from states to transitions.

## 📂 Project Structure

```text
MealyMoore-Studio/
│
├── public/
│
├── src/
│   ├── components/
│   ├── pages/
│   ├── algorithms/
│   ├── data/
│   ├── utils/
│   ├── App.jsx
│   └── main.jsx
│
├── index.html
├── package.json
├── package-lock.json
├── vite.config.js
└── README.md
```

*Note: The structure above illustrates the main project organization. Your actual folders and filenames may differ.*

## 💻 Run Locally

Follow these steps to run the project on your computer.

### Prerequisites

- Node.js
- npm
- Git

### 1. Clone the Repository

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
```

### 2. Navigate to the Project Folder

```bash
cd YOUR_PROJECT_FOLDER
```

### 3. Install Dependencies

```bash
npm install
```

### 4. Start the Development Server

```bash
npm run dev
```

### 5. Open in Browser

Visit the local URL displayed in your terminal, usually:

```text
http://localhost:5173
```

### 6. Create a Production Build

```bash
npm run build
```

## 🌐 Deployment

The project is deployed using **Render**.

**Live Application:**  
https://mealymoore-yd0g.onrender.com

## 🎯 Project Objectives

- Understand the working principles of Mealy and Moore machines.
- Automate the conversion process between both machine types.
- Reduce errors associated with manual state conversion.
- Visualize state transitions and output behavior.
- Provide an interactive learning environment for Automata Theory students.

## 📚 Learning Outcomes

Through this project, we explored:

- Finite State Machines (FSM).
- Mealy and Moore machine representations.
- State splitting and state generation.
- Transition table construction.
- Output sequence equivalence.
- Interactive graph visualization.
- Frontend development using React.js.
- Algorithm implementation using JavaScript.

## 🔮 Future Improvements

- Support for more complex finite-state machine configurations.
- Enhanced conversion explanations and visual animations.
- Additional test cases for edge-case validation.
- Improved machine export and sharing options.
- More educational examples and practice problems.
