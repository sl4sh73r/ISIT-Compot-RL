import gymnasium
import numpy as np
from gymnasium import spaces

class CompotEnv(gymnasium.Env):
    """
    Custom Gym environment for the Compot RL problem.
    Agent must pour compot between 5 glasses to equalize volumes.
    """
    def __init__(self, num_glasses=5, capacity=100, max_steps=200):
        super(CompotEnv, self).__init__()
        self.num_glasses = num_glasses
        self.capacity = capacity  # Максимальная емкость стакана
        self.max_steps = max_steps
        self.target = 20  # Целевой уровень (100 / 5 стаканов = 20)

        # Smart action space: source, target, and pour_type
        # pour_type: 0=all, 1=half, 2=to_target, 3=excess_only
        # This allows adaptive pouring based on current state
        self.pour_types = 4
        # Action space: (source, target, pour_type)
        # source: 0-4, target: 0-4, pour_type: 0-3
        self.n_actions = num_glasses * num_glasses * self.pour_types
        self.action_space = spaces.Discrete(self.n_actions)

        # Observation space: volumes + target for each glass + total dispersion
        # Shape: [glass0, glass1, ..., glass4, target, dispersion]
        self.observation_space = spaces.Box(low=0, high=capacity, shape=(num_glasses + 2,), dtype=np.float32)

        self.reset()

    def reset(self, seed=None, options=None):
        """Reset the environment to initial state with VARIED random volumes."""
        super().reset(seed=seed)
        
        # Total volume across all glasses = 100 (5 * 20)
        total_volume = self.num_glasses * self.target
        
        # Generate VERY DIFFERENT initial distributions for better learning
        # Use low alpha for high variance (each episode will be VERY different)
        alpha = self.np_random.uniform(0.1, 0.8, size=self.num_glasses)
        weights = self.np_random.dirichlet(alpha)
        raw_volumes = (weights * total_volume).astype(np.float32)
        
        # Clip to capacity bounds FIRST
        self.glasses = np.clip(raw_volumes, 0, self.capacity)
        
        # Check if any glass exceeded capacity during generation
        overflow = np.sum(raw_volumes > self.capacity)
        if overflow > 0:
            # Redistribute overflow to other glasses
            excess = np.sum(raw_volumes - self.glasses)
            available_indices = np.where(self.glasses < self.capacity)[0]
            if len(available_indices) > 0:
                # Add excess to glasses with space
                available_space = self.capacity - self.glasses[available_indices]
                redistribution = np.minimum(
                    excess / len(available_indices),
                    available_space
                )
                self.glasses[available_indices] += redistribution
        
        # Final normalization to ensure sum = 100
        current_sum = np.sum(self.glasses)
        if current_sum > 0 and not np.isclose(current_sum, total_volume):
            self.glasses = (self.glasses / current_sum) * total_volume
            # Re-clip after normalization
            self.glasses = np.clip(self.glasses, 0, self.capacity)
        
        # Ensure diversity: if all glasses are too similar, regenerate
        variance = np.var(self.glasses)
        if variance < 1.0:  # Too uniform, regenerate with more extreme distribution
            alpha = np.array([0.1, 0.1, 0.1, 2.0, 2.0])  # Force extreme difference
            self.np_random.shuffle(alpha)
            weights = self.np_random.dirichlet(alpha)
            self.glasses = (weights * total_volume).astype(np.float32)
            self.glasses = np.clip(self.glasses, 0, self.capacity)
        
        self.steps = 0
        self.lifts = 0
        self.current_held_source = None
        return self._get_obs(), {}

    def _get_obs(self):
        """Get observation with current state, target, and dispersion."""
        obs = np.zeros(self.num_glasses + 2, dtype=np.float32)
        obs[:self.num_glasses] = self.glasses
        obs[self.num_glasses] = self.target  # Add target info
        obs[self.num_glasses + 1] = self._calculate_dispersion()  # Add dispersion
        return obs

    def _action_decode(self, action):
        """Decode flat action to (source, target, pour_type) and calculate units."""
        source = action // (self.num_glasses * self.pour_types)
        remainder = action % (self.num_glasses * self.pour_types)
        target = remainder // self.pour_types
        pour_type = remainder % self.pour_types
        return source, target, pour_type
    
    def _calculate_pour_amount(self, source, target, pour_type):
        """Calculate pour amount based on pour_type and current state."""
        source_amount = self.glasses[source]
        target_space = self.capacity - self.glasses[target]
        
        if pour_type == 0:  # Pour ALL
            units = source_amount
        elif pour_type == 1:  # Pour HALF
            units = source_amount / 2
        elif pour_type == 2:  # Pour to bring TARGET to target level
            needed = self.target - self.glasses[target]
            units = min(source_amount, max(0, needed), target_space)
        elif pour_type == 3:  # Pour SOURCE's EXCESS (above target)
            excess = max(0, source_amount - self.target)
            units = min(excess, target_space)
        else:
            units = 0
        
        return units

    def step(self, action):
        """Execute one step in the environment."""
        source, target, pour_type = self._action_decode(action)
        self.steps += 1

        # Calculate dispersion BEFORE action
        dispersion_before = self._calculate_dispersion()

        # Lift penalty: increment lifts if changing source (but NOT if selecting same glass)
        lift_penalty = 0
        if source != target and self.current_held_source != source:
            self.lifts += 1
            self.current_held_source = source
            lift_penalty = -0.5  # Penalty for lifting

        # Pour logic
        illegal = False
        if source == target:
            # Not penalizing if selecting same glass (as per teacher's comment)
            reward = -0.01  # Minimal penalty for no-op
        else:
            # Calculate pour amount based on type
            units = self._calculate_pour_amount(source, target, pour_type)
            
            if units <= 0.001:  # Essentially zero
                reward = -0.1  # No-op penalty
            elif self.glasses[source] < 0.001:  # Empty source
                illegal = True
                reward = -1.0  # Penalty for pouring from empty
            else:
                # Valid pour
                pour_amount = min(units, self.glasses[source], self.capacity - self.glasses[target])
                self.glasses[source] -= pour_amount
                self.glasses[target] += pour_amount
                
                # Calculate dispersion AFTER action
                dispersion_after = self._calculate_dispersion()
                
                # Reward for REDUCING dispersion (getting closer to goal)
                dispersion_improvement = dispersion_before - dispersion_after
                reward = dispersion_improvement * 0.2  # Scale reward
                
                # Bonus for getting closer to target
                distance_to_target = np.sum(np.abs(self.glasses - self.target))
                if distance_to_target < 2.0:  # Very close
                    reward += 10.0
                elif distance_to_target < 5.0:  # Close
                    reward += 5.0
                elif distance_to_target < 10.0:  # Getting there
                    reward += 2.0
                
                # Small step penalty
                reward -= 0.1

        # Apply lift penalty
        reward += lift_penalty

        # Check success
        terminated = False
        truncated = False
        tolerance = 0.5  # Allow small tolerance
        success = np.all(np.abs(self.glasses - self.target) < tolerance)
        if success:
            reward += 100  # Big bonus for success
            terminated = True
        elif self.steps >= self.max_steps:
            truncated = True

        # Get full observation (glasses + target + dispersion)
        obs = self._get_obs()

        info = {
            'lifts': self.lifts,
            'dispersion': self._calculate_dispersion(),
            'illegal': illegal,
            'steps': self.steps,
            'success': success
        }

        return obs, reward, terminated, truncated, info

    def _calculate_dispersion(self):
        """Calculate the variance of glass volumes."""
        return np.var(self.glasses)

    def render(self, mode='human'):
        """Render the environment (optional)."""
        print(f"Glasses: {self.glasses}, Lifts: {self.lifts}, Steps: {self.steps}")

    def close(self):
        """Close the environment."""
        pass