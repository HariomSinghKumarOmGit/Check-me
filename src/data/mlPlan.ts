import { MLDayPlan } from "@/types/tracker";

export const ML_20_DAY_PLAN: MLDayPlan[] = [
  { day: 1, startVid: 1, endVid: 8, minutes: 164, topics: "Introduction to ML, Types of ML, ML Pipeline, Data Collection, Pandas & NumPy Refresh" },
  { day: 2, startVid: 9, endVid: 13, minutes: 161, topics: "Exploratory Data Analysis (EDA), Univariate & Bivariate Analysis, Data Profiling" },
  { day: 3, startVid: 14, endVid: 20, minutes: 182, topics: "Feature Engineering: Missing Values, Handling Categorical Data, One-Hot Encoding, Ordinal Encoding" },
  { day: 4, startVid: 21, endVid: 27, minutes: 182, topics: "ColumnTransformer, Feature Scaling, Standardization, Normalization, Outlier Detection & Removal" },
  { day: 5, startVid: 28, endVid: 33, minutes: 166, topics: "Mathematical Foundations: Linear Algebra Basics, Vector Mathematics, Matrix Operations for ML" },
  { day: 6, startVid: 34, endVid: 40, minutes: 164, topics: "Simple Linear Regression: Formulation, Cost Function, Ordinary Least Squares (OLS), R2 Score" },
  { day: 7, startVid: 41, endVid: 48, minutes: 183, topics: "Multiple Linear Regression: Matrix Formulation, Adjusted R2, Assumptions of Linear Regression" },
  { day: 8, startVid: 49, endVid: 52, minutes: 174, topics: "Gradient Descent Deep Dive: Batch GD, Stochastic GD, Mini-Batch GD, Learning Rates" },
  { day: 9, startVid: 53, endVid: 57, minutes: 221, topics: "Polynomial Regression, Bias-Variance Tradeoff, Regularization Concepts" },
  { day: 10, startVid: 58, endVid: 61, minutes: 163, topics: "Ridge Regression (L2) & Lasso Regression (L1), ElasticNet, Geometric Intuition" },
  { day: 11, startVid: 62, endVid: 68, minutes: 174, topics: "Logistic Regression: Sigmoid Function, Log-Loss, Odds Ratio, Maximum Likelihood Estimation" },
  { day: 12, startVid: 69, endVid: 75, minutes: 188, topics: "Multinomial Logistic Regression, Softmax, Classification Metrics: Precision, Recall, F1, ROC-AUC" },
  { day: 13, startVid: 76, endVid: 82, minutes: 218, topics: "Support Vector Machines (SVM): Hyperplanes, Hard vs Soft Margin, Slack Variables, Kernel Trick" },
  { day: 14, startVid: 83, endVid: 96, minutes: 216, topics: "Decision Trees: Information Gain, Entropy, Gini Impurity, CART Algorithm, Pruning" },
  { day: 15, startVid: 97, endVid: 103, minutes: 218, topics: "Ensemble Learning: Voting Classifiers, Bagging, Random Forests, Out-of-Bag Evaluation" },
  { day: 16, startVid: 104, endVid: 115, minutes: 213, topics: "Boosting: AdaBoost Mechanics, Exponential Loss, Sequential Error Corrections" },
  { day: 17, startVid: 116, endVid: 122, minutes: 207, topics: "Gradient Boosting (GBM), Residual Trees, XGBoost Architecture & Optimizations" },
  { day: 18, startVid: 123, endVid: 125, minutes: 166, topics: "Unsupervised Learning: K-Means Clustering, Elbow Method, Silhouette Analysis, DBSCAN" },
  { day: 19, startVid: 126, endVid: 130, minutes: 221, topics: "Dimensionality Reduction: Principal Component Analysis (PCA), Eigenvectors, t-SNE" },
  { day: 20, startVid: 131, endVid: 134, minutes: 188, topics: "End-to-End ML System Design: Deployment, Model Pipelines, Serialization & Project Wrap-up" }
];

export const TOTAL_ML_VIDEOS = 134;
export const TOTAL_ML_MINUTES = ML_20_DAY_PLAN.reduce((acc, curr) => acc + curr.minutes, 0); // 3770 mins (62h 50m)
