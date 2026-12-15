import { MLDayPlan } from "@/types/tracker";

export const NUMPY_PANDAS_PLAYLIST_URL = "https://www.youtube.com/playlist?list=PLEkC1_DzbPc6cFLC1uoDco7bszPKy4DnP";
export const AAML_PLAYLIST_URL = "https://www.youtube.com/playlist?list=PLKnIA16_RmvbeWZnhQRWRSrQeikmiUVci";

// ML & NumPy/Pandas starts after the final exam on Dec 26, 2026
export const ML_START_DATE = "2026-12-27";

// Phase 1: 15-Day NumPy + Pandas + Matplotlib + Seaborn Foundation (1 video per day from Dec 27, 2026 to Jan 10, 2027)
// Phase 2: Days 16-33: Applied AI & ML (AAML) 100 Days of Machine Learning Extended Plan (Jan 11 to Jan 28, 2027)
export const ML_20_DAY_PLAN: MLDayPlan[] = [
  // --- Phase 1: NumPy, Pandas, Matplotlib, Seaborn Foundation ---
  {
    day: 1,
    title: "Session 13 - Numpy Fundamentals",
    startVid: 1,
    endVid: 1,
    minutes: 122,
    topics: "NumPy arrays vs Python lists, memory layout, array creation, indexing, slicing, broadcasting basics",
    videoUrl: "https://www.youtube.com/watch?v=XF6DCrNTzug&list=PLEkC1_DzbPc6cFLC1uoDco7bszPKy4DnP&index=1",
    playlistUrl: NUMPY_PANDAS_PLAYLIST_URL,
    phase: "foundation",
    badge: "NumPy"
  },
  {
    day: 2,
    title: "Session 14 - Advanced Numpy",
    startVid: 2,
    endVid: 2,
    minutes: 109,
    topics: "Advanced indexing, boolean masking, vectorization, universal functions (ufuncs), reshaping & splitting",
    videoUrl: "https://www.youtube.com/watch?v=40xGMygHMDU&list=PLEkC1_DzbPc6cFLC1uoDco7bszPKy4DnP&index=2",
    playlistUrl: NUMPY_PANDAS_PLAYLIST_URL,
    phase: "foundation",
    badge: "NumPy"
  },
  {
    day: 3,
    title: "Session 15 - Numpy Tricks",
    startVid: 3,
    endVid: 3,
    minutes: 91,
    topics: "NumPy performance optimization, broadcasting deep dive, searching, sorting, counting & matrix operations",
    videoUrl: "https://www.youtube.com/watch?v=jFBpnd0G09o&list=PLEkC1_DzbPc6cFLC1uoDco7bszPKy4DnP&index=3",
    playlistUrl: NUMPY_PANDAS_PLAYLIST_URL,
    phase: "foundation",
    badge: "NumPy"
  },
  {
    day: 4,
    title: "Session 16 - Pandas Series",
    startVid: 4,
    endVid: 4,
    minutes: 127,
    topics: "Pandas Series architecture, index manipulation, Series methods, mathematical operations, filtering",
    videoUrl: "https://www.youtube.com/watch?v=zCDVUyq8lkw&list=PLEkC1_DzbPc6cFLC1uoDco7bszPKy4DnP&index=4",
    playlistUrl: NUMPY_PANDAS_PLAYLIST_URL,
    phase: "foundation",
    badge: "Pandas"
  },
  {
    day: 5,
    title: "Session 17 - Pandas DataFrame",
    startVid: 5,
    endVid: 5,
    minutes: 128,
    topics: "DataFrame fundamentals, column/row operations, loc vs iloc, read_csv parameters, summary stats",
    videoUrl: "https://www.youtube.com/watch?v=OG31yhRQxPI&list=PLEkC1_DzbPc6cFLC1uoDco7bszPKy4DnP&index=5",
    playlistUrl: NUMPY_PANDAS_PLAYLIST_URL,
    phase: "foundation",
    badge: "Pandas"
  },
  {
    day: 6,
    title: "Important Series Methods (Supplementary)",
    startVid: 6,
    endVid: 6,
    minutes: 25,
    topics: "Supplementary deep-dive on essential Series methods: value_counts, map, apply, sort_values, isnull",
    videoUrl: "https://www.youtube.com/watch?v=80QpbZA38HA&list=PLEkC1_DzbPc6cFLC1uoDco7bszPKy4DnP&index=6",
    playlistUrl: NUMPY_PANDAS_PLAYLIST_URL,
    phase: "foundation",
    badge: "Pandas"
  },
  {
    day: 7,
    title: "Session 18 - Important DataFrame Methods",
    startVid: 7,
    endVid: 7,
    minutes: 132,
    topics: "Filtering queries, sorting, apply, map, dropna, fillna, astype, and data transformation routines",
    videoUrl: "https://www.youtube.com/watch?v=zTa4MIrGTIE&list=PLEkC1_DzbPc6cFLC1uoDco7bszPKy4DnP&index=7",
    playlistUrl: NUMPY_PANDAS_PLAYLIST_URL,
    phase: "foundation",
    badge: "Pandas"
  },
  {
    day: 8,
    title: "Session 19 - GroupBy Object in Pandas",
    startVid: 8,
    endVid: 8,
    minutes: 129,
    topics: "Split-Apply-Combine pattern, groupby aggregation, transformation, filtering, multi-column grouping",
    videoUrl: "https://www.youtube.com/watch?v=LPBjF4_gZnI&list=PLEkC1_DzbPc6cFLC1uoDco7bszPKy4DnP&index=8",
    playlistUrl: NUMPY_PANDAS_PLAYLIST_URL,
    phase: "foundation",
    badge: "Pandas"
  },
  {
    day: 9,
    title: "Session 20 - Merging, Joining & Concatenating",
    startVid: 9,
    endVid: 9,
    minutes: 135,
    topics: "pd.concat, pd.merge, inner/outer/left/right joins, index-based joins, handling key mismatches",
    videoUrl: "https://www.youtube.com/watch?v=Ssy1EfK5S-o&list=PLEkC1_DzbPc6cFLC1uoDco7bszPKy4DnP&index=9",
    playlistUrl: NUMPY_PANDAS_PLAYLIST_URL,
    phase: "foundation",
    badge: "Pandas"
  },
  {
    day: 10,
    title: "Session 21 - MultiIndex Series and DataFrames",
    startVid: 10,
    endVid: 10,
    minutes: 118,
    topics: "Hierarchical indexing, multi-level slicing, stack & unstack, cross-section xs, pivot mechanics",
    videoUrl: "https://www.youtube.com/watch?v=QzoRUwz8DoM&list=PLEkC1_DzbPc6cFLC1uoDco7bszPKy4DnP&index=10",
    playlistUrl: NUMPY_PANDAS_PLAYLIST_URL,
    phase: "foundation",
    badge: "Pandas"
  },
  {
    day: 11,
    title: "Session 22 - Vectorized String Operations | DateTime in Pandas | Pivot Table",
    startVid: 11,
    endVid: 11,
    minutes: 126,
    topics: ".str accessor string manipulations, pd.to_datetime, dt accessor, resampling, pivot_table & crosstab",
    videoUrl: "https://www.youtube.com/watch?v=UE6DmRQJ2w8&list=PLEkC1_DzbPc6cFLC1uoDco7bszPKy4DnP&index=11",
    playlistUrl: NUMPY_PANDAS_PLAYLIST_URL,
    phase: "foundation",
    badge: "Pandas"
  },
  {
    day: 12,
    title: "Session 23 - Plotting using Matplotlib",
    startVid: 12,
    endVid: 12,
    minutes: 127,
    topics: "Matplotlib architecture, plt.plot, scatter, bar, hist, formatting, labels, titles, legends, subplots",
    videoUrl: "https://www.youtube.com/watch?v=XaKn_cKFlSY&list=PLEkC1_DzbPc6cFLC1uoDco7bszPKy4DnP&index=12",
    playlistUrl: NUMPY_PANDAS_PLAYLIST_URL,
    phase: "foundation",
    badge: "Matplotlib"
  },
  {
    day: 13,
    title: "Session 24 - Advanced Matplotlib",
    startVid: 13,
    endVid: 13,
    minutes: 133,
    topics: "Object-oriented Matplotlib (fig, ax), twinx, 3D plots, color maps, customizing spines, annotations",
    videoUrl: "https://www.youtube.com/watch?v=7YDc5xU9CQQ&list=PLEkC1_DzbPc6cFLC1uoDco7bszPKy4DnP&index=13",
    playlistUrl: NUMPY_PANDAS_PLAYLIST_URL,
    phase: "foundation",
    badge: "Matplotlib"
  },
  {
    day: 14,
    title: "Session 25 - Plotting using Seaborn",
    startVid: 14,
    endVid: 14,
    minutes: 110,
    topics: "Seaborn relational & categorical plots: scatterplot, lineplot, barplot, countplot, boxplot, violinplot",
    videoUrl: "https://www.youtube.com/watch?v=DWVLRhnuGqI&list=PLEkC1_DzbPc6cFLC1uoDco7bszPKy4DnP&index=14",
    playlistUrl: NUMPY_PANDAS_PLAYLIST_URL,
    phase: "foundation",
    badge: "Seaborn"
  },
  {
    day: 15,
    title: "Session 26 - Plotting using Seaborn Part 2",
    startVid: 15,
    endVid: 15,
    minutes: 101,
    topics: "Distribution plots: histplot, kdeplot, jointplot, pairplot, heatmap, FacetGrid, pairgrid",
    videoUrl: "https://www.youtube.com/watch?v=kLWeKeqc9Ms&list=PLEkC1_DzbPc6cFLC1uoDco7bszPKy4DnP&index=15",
    playlistUrl: NUMPY_PANDAS_PLAYLIST_URL,
    phase: "foundation",
    badge: "Seaborn"
  },

  // --- Phase 2: Applied AI & ML (AAML) Extended Plan (Resumes from Video 12 onwards) ---
  {
    day: 16,
    title: "AAML: EDA Part 2 & Data Profiling",
    startVid: 12,
    endVid: 13,
    minutes: 80,
    topics: "Bivariate & Multivariate Analysis, Data Profiling with pandas-profiling",
    videoUrl: "https://www.youtube.com/watch?list=PLKnIA16_RmvbeWZnhQRWRSrQeikmiUVci&index=12",
    playlistUrl: AAML_PLAYLIST_URL,
    phase: "ml_core",
    badge: "AAML Core"
  },
  {
    day: 17,
    title: "AAML: Feature Engineering — Missing Values & Encoding",
    startVid: 14,
    endVid: 20,
    minutes: 182,
    topics: "Feature Engineering: Missing Values, Handling Categorical Data, One-Hot Encoding, Ordinal Encoding",
    videoUrl: "https://www.youtube.com/watch?list=PLKnIA16_RmvbeWZnhQRWRSrQeikmiUVci&index=14",
    playlistUrl: AAML_PLAYLIST_URL,
    phase: "ml_core",
    badge: "AAML Core"
  },
  {
    day: 18,
    title: "AAML: ColumnTransformer, Scaling & Outliers",
    startVid: 21,
    endVid: 27,
    minutes: 182,
    topics: "ColumnTransformer, Feature Scaling, Standardization, Normalization, Outlier Detection & Removal",
    videoUrl: "https://www.youtube.com/watch?list=PLKnIA16_RmvbeWZnhQRWRSrQeikmiUVci&index=21",
    playlistUrl: AAML_PLAYLIST_URL,
    phase: "ml_core",
    badge: "AAML Core"
  },
  {
    day: 19,
    title: "AAML: Mathematical Foundations for ML",
    startVid: 28,
    endVid: 33,
    minutes: 166,
    topics: "Mathematical Foundations: Linear Algebra Basics, Vector Mathematics, Matrix Operations for ML",
    videoUrl: "https://www.youtube.com/watch?list=PLKnIA16_RmvbeWZnhQRWRSrQeikmiUVci&index=28",
    playlistUrl: AAML_PLAYLIST_URL,
    phase: "ml_core",
    badge: "AAML Core"
  },
  {
    day: 20,
    title: "AAML: Simple Linear Regression & Cost Functions",
    startVid: 34,
    endVid: 40,
    minutes: 164,
    topics: "Simple Linear Regression: Formulation, Cost Function, Ordinary Least Squares (OLS), R2 Score",
    videoUrl: "https://www.youtube.com/watch?list=PLKnIA16_RmvbeWZnhQRWRSrQeikmiUVci&index=34",
    playlistUrl: AAML_PLAYLIST_URL,
    phase: "ml_core",
    badge: "AAML Core"
  },
  {
    day: 21,
    title: "AAML: Multiple Linear Regression & Assumptions",
    startVid: 41,
    endVid: 48,
    minutes: 183,
    topics: "Multiple Linear Regression: Matrix Formulation, Adjusted R2, Assumptions of Linear Regression",
    videoUrl: "https://www.youtube.com/watch?list=PLKnIA16_RmvbeWZnhQRWRSrQeikmiUVci&index=41",
    playlistUrl: AAML_PLAYLIST_URL,
    phase: "ml_core",
    badge: "AAML Core"
  },
  {
    day: 22,
    title: "AAML: Gradient Descent Deep Dive",
    startVid: 49,
    endVid: 52,
    minutes: 174,
    topics: "Gradient Descent Deep Dive: Batch GD, Stochastic GD, Mini-Batch GD, Learning Rates",
    videoUrl: "https://www.youtube.com/watch?list=PLKnIA16_RmvbeWZnhQRWRSrQeikmiUVci&index=49",
    playlistUrl: AAML_PLAYLIST_URL,
    phase: "ml_core",
    badge: "AAML Core"
  },
  {
    day: 23,
    title: "AAML: Polynomial Regression & Regularization",
    startVid: 53,
    endVid: 57,
    minutes: 221,
    topics: "Polynomial Regression, Bias-Variance Tradeoff, Regularization Concepts",
    videoUrl: "https://www.youtube.com/watch?list=PLKnIA16_RmvbeWZnhQRWRSrQeikmiUVci&index=53",
    playlistUrl: AAML_PLAYLIST_URL,
    phase: "ml_core",
    badge: "AAML Core"
  },
  {
    day: 24,
    title: "AAML: Ridge, Lasso & ElasticNet",
    startVid: 58,
    endVid: 61,
    minutes: 163,
    topics: "Ridge Regression (L2) & Lasso Regression (L1), ElasticNet, Geometric Intuition",
    videoUrl: "https://www.youtube.com/watch?list=PLKnIA16_RmvbeWZnhQRWRSrQeikmiUVci&index=58",
    playlistUrl: AAML_PLAYLIST_URL,
    phase: "ml_core",
    badge: "AAML Core"
  },
  {
    day: 25,
    title: "AAML: Logistic Regression & Log-Loss",
    startVid: 62,
    endVid: 68,
    minutes: 174,
    topics: "Logistic Regression: Sigmoid Function, Log-Loss, Odds Ratio, Maximum Likelihood Estimation",
    videoUrl: "https://www.youtube.com/watch?list=PLKnIA16_RmvbeWZnhQRWRSrQeikmiUVci&index=62",
    playlistUrl: AAML_PLAYLIST_URL,
    phase: "ml_core",
    badge: "AAML Core"
  },
  {
    day: 26,
    title: "AAML: Softmax & Classification Metrics",
    startVid: 69,
    endVid: 75,
    minutes: 188,
    topics: "Multinomial Logistic Regression, Softmax, Classification Metrics: Precision, Recall, F1, ROC-AUC",
    videoUrl: "https://www.youtube.com/watch?list=PLKnIA16_RmvbeWZnhQRWRSrQeikmiUVci&index=69",
    playlistUrl: AAML_PLAYLIST_URL,
    phase: "ml_core",
    badge: "AAML Core"
  },
  {
    day: 27,
    title: "AAML: Support Vector Machines (SVM)",
    startVid: 76,
    endVid: 82,
    minutes: 218,
    topics: "Support Vector Machines (SVM): Hyperplanes, Hard vs Soft Margin, Slack Variables, Kernel Trick",
    videoUrl: "https://www.youtube.com/watch?list=PLKnIA16_RmvbeWZnhQRWRSrQeikmiUVci&index=76",
    playlistUrl: AAML_PLAYLIST_URL,
    phase: "ml_core",
    badge: "AAML Core"
  },
  {
    day: 28,
    title: "AAML: Decision Trees & Splitting Criteria",
    startVid: 83,
    endVid: 96,
    minutes: 216,
    topics: "Decision Trees: Information Gain, Entropy, Gini Impurity, CART Algorithm, Pruning",
    videoUrl: "https://www.youtube.com/watch?list=PLKnIA16_RmvbeWZnhQRWRSrQeikmiUVci&index=83",
    playlistUrl: AAML_PLAYLIST_URL,
    phase: "ml_core",
    badge: "AAML Core"
  },
  {
    day: 29,
    title: "AAML: Ensemble Learning & Random Forests",
    startVid: 97,
    endVid: 103,
    minutes: 218,
    topics: "Ensemble Learning: Voting Classifiers, Bagging, Random Forests, Out-of-Bag Evaluation",
    videoUrl: "https://www.youtube.com/watch?list=PLKnIA16_RmvbeWZnhQRWRSrQeikmiUVci&index=97",
    playlistUrl: AAML_PLAYLIST_URL,
    phase: "ml_core",
    badge: "AAML Core"
  },
  {
    day: 30,
    title: "AAML: Boosting & AdaBoost",
    startVid: 104,
    endVid: 115,
    minutes: 213,
    topics: "Boosting: AdaBoost Mechanics, Exponential Loss, Sequential Error Corrections",
    videoUrl: "https://www.youtube.com/watch?list=PLKnIA16_RmvbeWZnhQRWRSrQeikmiUVci&index=104",
    playlistUrl: AAML_PLAYLIST_URL,
    phase: "ml_core",
    badge: "AAML Core"
  },
  {
    day: 31,
    title: "AAML: Gradient Boosting & XGBoost",
    startVid: 116,
    endVid: 122,
    minutes: 207,
    topics: "Gradient Boosting (GBM), Residual Trees, XGBoost Architecture & Optimizations",
    videoUrl: "https://www.youtube.com/watch?list=PLKnIA16_RmvbeWZnhQRWRSrQeikmiUVci&index=116",
    playlistUrl: AAML_PLAYLIST_URL,
    phase: "ml_core",
    badge: "AAML Core"
  },
  {
    day: 32,
    title: "AAML: Unsupervised Learning & Clustering",
    startVid: 123,
    endVid: 125,
    minutes: 166,
    topics: "Unsupervised Learning: K-Means Clustering, Elbow Method, Silhouette Analysis, DBSCAN",
    videoUrl: "https://www.youtube.com/watch?list=PLKnIA16_RmvbeWZnhQRWRSrQeikmiUVci&index=123",
    playlistUrl: AAML_PLAYLIST_URL,
    phase: "ml_core",
    badge: "AAML Core"
  },
  {
    day: 33,
    title: "AAML: Dimensionality Reduction & ML System Design",
    startVid: 126,
    endVid: 134,
    minutes: 221,
    topics: "Dimensionality Reduction: PCA, t-SNE, End-to-End ML System Design & Model Pipelines",
    videoUrl: "https://www.youtube.com/watch?list=PLKnIA16_RmvbeWZnhQRWRSrQeikmiUVci&index=126",
    playlistUrl: AAML_PLAYLIST_URL,
    phase: "ml_core",
    badge: "AAML Core"
  }
];

export const TOTAL_ML_DAYS = ML_20_DAY_PLAN.length; // 33 days total
export const NUMPY_PANDAS_DAYS = 15;
export const AAML_EXTENDED_DAYS = TOTAL_ML_DAYS - NUMPY_PANDAS_DAYS; // 18 days

export const TOTAL_ML_MINUTES = ML_20_DAY_PLAN.reduce((acc, curr) => acc + curr.minutes, 0);
export const FOUNDATION_TOTAL_MINUTES = ML_20_DAY_PLAN.filter(p => p.phase === "foundation").reduce((acc, curr) => acc + curr.minutes, 0); // 1824 mins (~30.4h)
