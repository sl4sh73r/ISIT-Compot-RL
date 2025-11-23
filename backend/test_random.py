from envs.compot_env import CompotEnv
import numpy as np

env = CompotEnv()
print(f"Capacity: {env.capacity}, Target: {env.target}\n")

for i in range(5):
    obs, info = env.reset()
    print(f'Reset {i+1}:')
    print(f'  Glasses: {env.glasses}')
    print(f'  Sum: {env.glasses.sum():.2f}')
    print(f'  Variance: {np.var(env.glasses):.2f}')
    print(f'  Min: {env.glasses.min():.2f}, Max: {env.glasses.max():.2f}')
    print(f'  All within capacity? {np.all(env.glasses <= env.capacity)}')
    print()
