import numpy as np

def calculate_dispersion(glasses):
    """
    Calculate the variance (dispersion) of glass volumes.
    """
    return np.var(glasses)

def check_success(glasses, target):
    """
    Check if all glasses have the target volume.
    """
    return np.all(glasses == target)

def action_encode(source, target, units, num_glasses=5, capacity=30):
    """
    Encode (source, target, units) to flat action index.
    """
    return source * (num_glasses * (capacity + 1)) + target * (capacity + 1) + units

def action_decode(action, num_glasses=5, capacity=30):
    """
    Decode flat action index to (source, target, units).
    """
    source = action // (num_glasses * (capacity + 1))
    remainder = action % (num_glasses * (capacity + 1))
    target = remainder // (capacity + 1)
    units = remainder % (capacity + 1)
    return source, target, units