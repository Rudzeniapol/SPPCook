import { Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { RequireAuth } from './components/RequireAuth';
import { FavoritesPage } from './pages/FavoritesPage';
import { HomePage } from './pages/HomePage';
import { MyRecipesPage } from './pages/MyRecipesPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { ProfilePage } from './pages/ProfilePage';
import { RecipeDetailPage } from './pages/RecipeDetailPage';
import { RecipeFormPage } from './pages/RecipeFormPage';
import { LoginPage, RegisterPage } from './pages/AuthPages';

export function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<HomePage />} />
        <Route path="login" element={<LoginPage />} />
        <Route path="register" element={<RegisterPage />} />

        <Route element={<RequireAuth />}>
          <Route path="favorites" element={<FavoritesPage />} />
          <Route path="my-recipes" element={<MyRecipesPage />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="recipes/new" element={<RecipeFormPage />} />
          <Route path="recipes/:id/edit" element={<RecipeFormPage />} />
        </Route>

        {/* Детальная страница ниже new/edit, чтобы статические сегменты не перехватывались */}
        <Route path="recipes/:id" element={<RecipeDetailPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
